import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// The API serves the built app from the same origin (port 8080). In dev, Vite proxies /api to it.
export default defineConfig({
  base: "/",
  plugins: [
    react(),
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
        background_color: "#101010",
        theme_color: "#101010",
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
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    proxy: { "/api": "http://localhost:8080" },
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{js,jsx}"],
  },
});
