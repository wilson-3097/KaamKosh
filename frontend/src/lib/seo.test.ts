import { beforeEach, describe, expect, it } from "vitest";
import { applySeo } from "./seo.ts";

const meta = (k: string) =>
  document.head.querySelector(`meta[name="${k}"],meta[property="${k}"]`)?.getAttribute("content");

describe("applySeo", () => {
  beforeEach(() => {
    document.head.innerHTML = "";
  });

  it("indexes a public page with canonical and social tags", () => {
    applySeo({ path: "/login", title: "Log in | KaamKosh", indexable: true, lang: "en" });
    expect(document.title).toBe("Log in | KaamKosh");
    expect(meta("robots")).toBe("index,follow");
    expect(meta("og:title")).toBe("Log in | KaamKosh");
    expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toContain(
      "/login",
    );
    expect(document.documentElement.lang).toBe("en");
  });

  it("keeps the description within 160 characters", () => {
    applySeo({ path: "/signup", indexable: true });
    expect((meta("description") ?? "").length).toBeLessThanOrEqual(160);
  });

  it("noindexes app routes and drops canonical, social tags and JSON-LD", () => {
    applySeo({ path: "/login", indexable: true });
    document.head.insertAdjacentHTML("beforeend", '<script id="seo-jsonld"></script>');
    applySeo({ path: "/jobs" });
    expect(meta("robots")).toBe("noindex,nofollow");
    expect(document.head.querySelector('link[rel="canonical"]')).toBeNull();
    expect(meta("og:title")).toBeUndefined();
    expect(document.getElementById("seo-jsonld")).toBeNull();
  });

  it("ignores a language outside the five", () => {
    document.documentElement.lang = "hi";
    applySeo({ path: "/jobs", lang: "fr" });
    expect(document.documentElement.lang).toBe("hi");
  });

  it("never indexes a path that is not public, even when asked", () => {
    applySeo({ path: "/home", indexable: true });
    expect(meta("robots")).toBe("noindex,nofollow");
  });
});
