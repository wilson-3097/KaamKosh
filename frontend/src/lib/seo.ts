import { useEffect } from "react";

// Per-route head manager: title, description, canonical, Open Graph, Twitter, robots.
// Only /login and /signup are public. Every other route is noindex,nofollow. Never put user data in here.

export type SeoInput = {
  path: string;
  title?: string;
  description?: string;
  lang?: string;
  /** Default false: a route is private unless it says otherwise. */
  indexable?: boolean;
};

export const SEO_LANGS = ["en", "hi", "kn", "bn", "ta"];
export const PUBLIC_PATHS = ["/login", "/signup"];
export const DEFAULT_TITLE = "KaamKosh: speak, and the work is written down";
export const DEFAULT_DESCRIPTION =
  "KaamKosh is a voice-first job book for small shops and workshops. Say the job, and it is written down in Hindi, English, Kannada, Bengali or Tamil.";

/** The site origin from VITE_SITE_URL, no trailing slash; "" when unset (links stay relative). */
export function siteUrl(): string {
  return String((import.meta as { env?: Record<string, string> }).env?.VITE_SITE_URL ?? "").replace(
    /\/+$/,
    "",
  );
}

function setMeta(attr: "name" | "property", key: string, content: string | null) {
  const head = document.head;
  let el = head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (content === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(href: string | null) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (href === null) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement("link");
    el.rel = "canonical";
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Writes the head for one route. Safe to call again on every navigation. */
export function applySeo(input: SeoInput) {
  if (typeof document === "undefined") return;
  const indexable = input.indexable === true && PUBLIC_PATHS.includes(input.path);
  const title = input.title ?? DEFAULT_TITLE;
  const description = input.description ?? DEFAULT_DESCRIPTION;
  const url = `${siteUrl()}${input.path}`;

  document.title = title;
  if (input.lang && SEO_LANGS.includes(input.lang)) document.documentElement.lang = input.lang;
  setMeta("name", "robots", indexable ? "index,follow" : "noindex,nofollow");
  setMeta("name", "description", description);
  // Private pages have no canonical, no social card and no structured data.
  setCanonical(indexable ? url : null);
  setMeta("property", "og:title", indexable ? title : null);
  setMeta("property", "og:description", indexable ? description : null);
  setMeta("property", "og:url", indexable && siteUrl() ? url : null);
  setMeta("name", "twitter:title", indexable ? title : null);
  setMeta("name", "twitter:description", indexable ? description : null);
  if (!indexable) document.getElementById("seo-jsonld")?.remove();
}

/** Call from a page component: `useSeo({ path: "/login", title, indexable: true })`. */
export function useSeo(input: SeoInput) {
  // Runs after each render with plain values; applySeo is idempotent.
  const { path, title, description, lang, indexable } = input;
  useEffect(() => {
    applySeo({ path, title, description, lang, indexable });
  }, [path, title, description, lang, indexable]);
}
