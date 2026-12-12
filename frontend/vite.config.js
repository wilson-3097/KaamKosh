import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// VITE_SITE_URL is the public origin (no trailing slash). Unset, no canonical, social image URL, sitemap or
// Sitemap line is written (no made-up host): set it for a real build.
const SITE_URL = (process.env.VITE_SITE_URL ?? "").replace(/\/+$/, "");
const PUBLIC_PATHS = ["/login", "/signup"];

// Fills %SITE_URL% in index.html and writes robots.txt and sitemap.xml (public pages only).
function seoFiles() {
  const site = SITE_URL;
  return {
    name: "kaamkosh-seo",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        // Preload the two latin body and display fonts (hashed names, so found in the bundle). Dev has no bundle.
        const fonts = Object.keys(ctx.bundle ?? {}).filter((f) =>
          /(hanken-grotesk|bricolage-grotesque)-latin-wght-normal-.*\.woff2$/.test(f),
        );
        const links = fonts
          .map((f) => `<link rel="preload" href="/${f}" as="font" type="font/woff2" crossorigin />`)
          .join("\n    ");
        // Unset: drop the tags that carry the placeholder rather than point them at another host.
        const filled = site
          ? html.replaceAll("%SITE_URL%", site)
          : html.replace(/^[ \t]*<[^<>]*%SITE_URL%[^<>]*>\n/gm, "");
        return filled.replace("</head>", `${links}\n  </head>`);
      },
    },
    generateBundle() {
      const urls = PUBLIC_PATHS.map((p) => `  <url><loc>${site}${p}</loc></url>`).join("\n");
      if (site)
        this.emitFile({
          type: "asset",
          fileName: "sitemap.xml",
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
      this.emitFile({
        type: "asset",
        fileName: "robots.txt",
        source: `User-agent: *\n${PUBLIC_PATHS.map((p) => `Allow: ${p}$`).join("\n")}\nDisallow: /api/\nDisallow: /home\nDisallow: /jobs\nDisallow: /job\nDisallow: /customers/\nDisallow: /ask\nDisallow: /hisaab\nDisallow: /team\nDisallow: /settings/${site ? `\n\nSitemap: ${site}/sitemap.xml` : ""}\n`,
      });
    },
  };
}

// The API serves the built app from the same origin (port 8080). In dev, Vite proxies /api to it.
export default defineConfig({
  base: "/",
  plugins: [
    react(),
    seoFiles(),
    tailwindcss(),
    // Installable, and the app shell opens without a network. Nothing is saved offline; /api is never cached.
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.svg", "favicon-48.png", "apple-touch-icon.png"],
      manifest: {
        name: "KaamKosh",
        short_name: "KaamKosh",
        description: "Speak, and the work is written down.",
        lang: "hi",
        // The app's identity: it stays the same install if start_url ever changes.
        id: "/",
        start_url: "/",
        scope: "/",
        categories: ["business", "productivity"],
        display: "standalone",
        orientation: "portrait",
        background_color: "#101212",
        theme_color: "#101212",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          // Full-bleed, the mark inside the safe zone: a launcher may cut these to any shape.
          {
            src: "/icon-maskable-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "/icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
          // The mark alone, for a launcher that tints its icons.
          {
            src: "/icon-monochrome-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "monochrome",
          },
        ],
        // Real screens: with these a browser shows its fuller install sheet. They are fetched only then.
        screenshots: [
          {
            src: "/screenshots/phone-jobs.png",
            sizes: "390x844",
            type: "image/png",
            form_factor: "narrow",
            label: "Job cards",
          },
          {
            src: "/screenshots/phone-home.png",
            sizes: "390x844",
            type: "image/png",
            form_factor: "narrow",
            label: "Home",
          },
          {
            src: "/screenshots/wide-home.png",
            sizes: "1440x900",
            type: "image/png",
            form_factor: "wide",
            label: "Home",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2}"],
        // Only an install sheet asks for these: they are not part of the app shell.
        globIgnores: ["screenshots/**"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//, /^\/(robots\.txt|sitemap\.xml)$/],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    // ws: the live speech socket. No changeOrigin, so the API sees the page's own Host, as it does behind nginx.
    proxy: { "/api": { target: "http://localhost:8080", ws: true } },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx,ts,tsx}"],
  },
});
