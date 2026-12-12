import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { brotliCompressSync } from "node:zlib";
import { buildApp } from "./app.ts";
import { closeTestDb, makeKit, testDb } from "./testkit.ts";

after(closeTestDb);

const get = async (
  env: Record<string, string>,
  url: string,
  headers: Record<string, string> = {},
) => {
  const kit = await makeKit({ env, seed: false });
  const res = await kit.app.inject({ method: "GET", url, headers });
  return { status: res.statusCode, body: res.body, headers: res.headers };
};
const health = async (env: Record<string, string>) => {
  const r = await get(env, "/api/health");
  assert.equal(r.status, 200);
  return JSON.parse(r.body) as { mode: unknown; version: string };
};

test("health with no keys", async () => {
  const h = await health({});
  assert.deepEqual(h.mode, { speech: "none", nlu: "rules", limited: false });
  assert.ok(h.version.length > 0);
});

test("health with every key set", async () => {
  const h = await health({
    SARVAM_API_KEY: "x",
    LLM_API_KEY: "y",
    LLM_BASE_URL: "https://llm.test/v1",
    LLM_MODEL: "m",
  });
  assert.deepEqual(h.mode, { speech: "sarvam", nlu: "model", limited: false });
});

test("one key turns the model on, with Groq's base URL and model as the defaults", async () => {
  // The same Groq key also turns speech on, through Whisper (Phase 6).
  assert.deepEqual((await health({ LLM_API_KEY: "y" })).mode, {
    speech: "sarvam",
    nlu: "model",
    limited: false,
  });
  assert.deepEqual((await health({ LLM_API_KEY: "  " })).mode, {
    speech: "none",
    nlu: "rules",
    limited: false,
  });
  assert.deepEqual((await health({ LLM_BASE_URL: "https://x", LLM_MODEL: "m" })).mode, {
    speech: "none",
    nlu: "rules",
    limited: false,
  });
});

test("a model key and a model, with no base URL, uses the default base URL", async () => {
  assert.equal(
    ((await health({ LLM_API_KEY: "y", LLM_MODEL: "m" })).mode as { nlu: string }).nlu,
    "model",
  );
});

test("an unknown path and a wrong method are 404 JSON", async () => {
  const a = await get({}, "/api/nope");
  assert.equal(a.status, 404);
  assert.deepEqual(JSON.parse(a.body), { error: "not_found" });
  const kit = await makeKit({ seed: false });
  const b = await kit.app.inject({ method: "POST", url: "/api/health" });
  assert.equal(b.statusCode, 404);
  assert.deepEqual(JSON.parse(b.body), { error: "not_found" });
});

test("a route that throws is a bare 500", async () => {
  const kit = await makeKit({ seed: false });
  const app = buildApp({ db: kit.db, now: () => new Date(), env: {}, fetch });
  app.get("/api/boom", async () => {
    throw new Error("secret detail");
  });
  const res = await app.inject({ method: "GET", url: "/api/boom" });
  assert.equal(res.statusCode, 500);
  assert.deepEqual(JSON.parse(res.body), { error: "server_error" });
});

test("malformed JSON is 400 and an oversize body is 413", async () => {
  const kit = await makeKit({ seed: false });
  const app = buildApp({ db: kit.db, now: () => new Date(), env: {}, fetch });
  app.post("/api/echo", async (req) => req.body);
  const bad = await app.inject({
    method: "POST",
    url: "/api/echo",
    headers: { "content-type": "application/json" },
    payload: "{nope",
  });
  assert.equal(bad.statusCode, 400);
  assert.deepEqual(JSON.parse(bad.body), { error: "bad_request" });
  const big = await app.inject({
    method: "POST",
    url: "/api/echo",
    headers: { "content-type": "application/json" },
    payload: JSON.stringify({ x: "a".repeat(11_000) }),
  });
  assert.equal(big.statusCode, 413);
  assert.deepEqual(JSON.parse(big.body), { error: "too_large" });
});

test("the web app: files, the fallback to index.html, and never a file outside the folder", async () => {
  const root = mkdtempSync(join(tmpdir(), "kk-web-"));
  mkdirSync(join(root, "assets"));
  writeFileSync(join(root, "index.html"), "<html>home</html>");
  writeFileSync(join(root, "assets", "a.js"), "console.log(1)");
  writeFileSync(join(root, "..", "kk-outside.txt"), "secret");
  const env = { WEB_DIR: root };
  assert.equal((await get(env, "/")).body, "<html>home</html>");
  assert.equal((await get(env, "/assets/a.js")).body, "console.log(1)");
  assert.equal((await get(env, "/jobs/12")).body, "<html>home</html>");
  for (const evil of [
    "/../kk-outside.txt",
    "/assets/%2e%2e/%2e%2e/kk-outside.txt",
    "/%2e%2e/kk-outside.txt",
  ]) {
    const r = await get(env, evil);
    assert.ok(!r.body.includes("secret"), evil);
  }
  assert.equal((await get(env, "/api/nope")).status, 404);
});

const IMMUTABLE = "public, max-age=31536000, immutable";

test("the web app: hashed assets are cached for a year, everything else is no-cache", async () => {
  const root = mkdtempSync(join(tmpdir(), "kk-web-"));
  mkdirSync(join(root, "assets"));
  writeFileSync(join(root, "index.html"), "<html>home</html>");
  writeFileSync(join(root, "assets", "a.js"), "console.log(1)");
  const env = { WEB_DIR: root };
  assert.equal((await get(env, "/assets/a.js")).headers["cache-control"], IMMUTABLE);
  assert.equal((await get(env, "/index.html")).headers["cache-control"], "no-cache");
  assert.equal((await get(env, "/jobs/12")).headers["cache-control"], "no-cache");
  assert.equal((await get(env, "/p/abc")).headers["cache-control"], "no-cache");
});

test("the web app: a missing script or manifest is a 404, never the page", async () => {
  const root = mkdtempSync(join(tmpdir(), "kk-web-"));
  writeFileSync(join(root, "index.html"), "<html>home</html>");
  const env = { WEB_DIR: root };
  for (const url of [
    "/assets/nope-123.js",
    "/assets/nope.js?v=1",
    "/sw.js",
    "/registerSW.js",
    "/workbox-x.js",
    "/manifest.webmanifest",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    const r = await get(env, url);
    assert.equal(r.status, 404, url);
    assert.deepEqual(JSON.parse(r.body), { error: "not_found" }, url);
  }
  // Only those names are strict: a screen with a dot or a nested workbox path is still the page.
  assert.equal((await get(env, "/workbox/x.js")).body, "<html>home</html>");
  assert.equal((await get(env, "/jobs/1.5")).body, "<html>home</html>");
});

test("the web app: a precompressed .br file is sent when the request accepts br", async () => {
  const root = mkdtempSync(join(tmpdir(), "kk-web-"));
  mkdirSync(join(root, "assets"));
  const js = "console.log('hello hello hello hello hello hello');";
  const page = "<html>home home home home home home</html>";
  writeFileSync(join(root, "assets", "a.js"), js);
  writeFileSync(join(root, "assets", "a.js.br"), brotliCompressSync(js));
  writeFileSync(join(root, "index.html"), page);
  writeFileSync(join(root, "index.html.br"), brotliCompressSync(page));
  const env = { WEB_DIR: root };
  const kit = await makeKit({ env, seed: false });
  const ask = (url: string, headers: Record<string, string>) =>
    kit.app.inject({ method: "GET", url, headers });

  const br = await ask("/assets/a.js", { "accept-encoding": "br" });
  assert.equal(br.headers["content-encoding"], "br");
  assert.match(String(br.headers["content-type"]), /javascript/);
  assert.match(String(br.headers.vary), /accept-encoding/i);
  assert.equal(br.headers["cache-control"], IMMUTABLE);
  assert.deepEqual(br.rawPayload, brotliCompressSync(js));

  const plain = await ask("/assets/a.js", {});
  assert.equal(plain.headers["content-encoding"], undefined);
  assert.equal(plain.body, js);

  const fallback = await ask("/jobs/12", { "accept-encoding": "br" });
  assert.equal(fallback.headers["content-encoding"], "br");
  assert.match(String(fallback.headers["content-type"]), /html/);
  assert.equal(fallback.headers["cache-control"], "no-cache");
  const home = await ask("/", { "accept-encoding": "br" });
  assert.equal(home.headers["content-encoding"], "br");
  // HEAD answers like GET: "/" through its own route, a screen through the fallback.
  for (const url of ["/", "/jobs/12"]) {
    const head = await kit.app.inject({
      method: "HEAD",
      url,
      headers: { "accept-encoding": "gzip, br" },
    });
    assert.equal(head.statusCode, 200, url);
    assert.equal(head.headers["content-encoding"], "br", url);
    assert.equal(head.headers["cache-control"], "no-cache", url);
  }
  assert.equal((await kit.app.inject({ method: "HEAD", url: "/sw.js" })).statusCode, 404);
});

test("with WEB_DIR unset a GET outside /api is 404", async () => {
  assert.equal((await get({}, "/")).status, 404);
});

test("CORS answers a listed origin and nobody else", async () => {
  const env = { CORS_ORIGINS: "https://app.test, https://other.test" };
  const listed = await get(env, "/api/health", { origin: "https://other.test" });
  assert.equal(listed.headers["access-control-allow-origin"], "https://other.test");
  assert.equal(listed.headers.vary, "Origin");
  assert.equal(
    (await get(env, "/api/health", { origin: "https://evil.test" })).headers[
      "access-control-allow-origin"
    ],
    undefined,
  );
  assert.equal(
    (await get({}, "/api/health", { origin: "https://app.test" })).headers[
      "access-control-allow-origin"
    ],
    undefined,
  );
  const kit = await makeKit({ env, seed: false });
  const pre = await kit.app.inject({
    method: "OPTIONS",
    url: "/api/jobs",
    headers: { origin: "https://app.test" },
  });
  assert.equal(pre.statusCode, 204);
  assert.match(String(pre.headers["access-control-allow-headers"]), /Authorization/);
  assert.match(String(pre.headers["access-control-allow-methods"]), /POST/);
});

test("health is 503 when the database fails", async () => {
  const kit = await makeKit({ seed: false });
  const broken = {
    ...kit.db,
    query: async () => {
      throw new Error("db down");
    },
  } as typeof kit.db;
  const app = buildApp({ db: broken, now: () => new Date(), env: {}, fetch });
  const res = await app.inject({ method: "GET", url: "/api/health" });
  assert.equal(res.statusCode, 503);
});

// S4 (28 Nov review): a passport link's token is the link's whole secret, and the request log wrote it in the URL.
test("the request log never holds a passport token", async () => {
  const lines: string[] = [];
  const app = buildApp(
    { db: await testDb(), now: () => new Date(), env: {}, fetch },
    { logger: true, logStream: { write: (line: string) => lines.push(line) } },
  );
  await app.ready();
  const token = "SeCrEt-passport-token-24";
  for (const url of [`/api/passport/${token}`, `/p/${token}?utm=1`, "/api/health"])
    await app.inject({ method: "GET", url });
  await app.close();
  const log = lines.join("");
  assert.ok(log.includes("/api/health"), "the log still names the other requests");
  assert.ok(log.includes("/api/passport/"), "and the route a passport was asked on");
  assert.ok(!log.includes(token), "but not the token");
});

// S9: the headers every response carries, the web app's files too: no sniffing a type, no referrer (a passport page's
// link must not leak in a Referer), and no framing by another site.
test("every response carries the safe headers, the API's and the web app's", async () => {
  const root = mkdtempSync(join(tmpdir(), "kk-web-"));
  writeFileSync(join(root, "index.html"), "<html>home</html>");
  for (const [url, env] of [
    ["/api/health", {}],
    ["/api/nope", {}],
    ["/", { WEB_DIR: root }],
    ["/jobs/12", { WEB_DIR: root }],
  ] as const) {
    const r = await get({ ...env }, url);
    assert.equal(r.headers["x-content-type-options"], "nosniff", url);
    assert.equal(r.headers["referrer-policy"], "no-referrer", url);
    assert.equal(r.headers["x-frame-options"], "SAMEORIGIN", url);
    assert.match(String(r.headers["strict-transport-security"]), /max-age=\d+/, url);
    assert.match(
      String(r.headers["content-security-policy"]),
      /default-src 'self'.*object-src 'none'/,
      url,
    );
    assert.equal(
      r.headers["permissions-policy"],
      "microphone=(self), camera=(), geolocation=()",
      url,
    );
    const csp = String(r.headers["content-security-policy"]);
    assert.match(csp, /frame-ancestors 'self'/, url);
    assert.match(csp, /connect-src 'self'(;|$)/, url);
    assert.match(csp, /media-src 'self' blob: data:/, url);
  }
});

test("API answers carry Cache-Control private, no-cache; a route's own rule and the web files keep theirs", async () => {
  const kit = await makeKit();
  const token = await kit.login("9000000001", "111111");
  const ok = await kit.app.inject({
    method: "GET",
    url: "/api/me",
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(ok.statusCode, 200);
  assert.equal(ok.headers["cache-control"], "private, no-cache");
  const no = await kit.app.inject({ method: "GET", url: "/api/me" });
  assert.equal(no.statusCode, 401);
  assert.equal(no.headers["cache-control"], "private, no-cache");
  const root = mkdtempSync(join(tmpdir(), "kk-web-"));
  writeFileSync(join(root, "index.html"), "<html>home</html>");
  const page = await get({ WEB_DIR: root }, "/");
  assert.equal(page.headers["cache-control"], "no-cache");
});

test("/api/tts keeps its own Cache-Control", async () => {
  const kit = await makeKit({ env: { SARVAM_API_KEY: "k", TTS_PROVIDER_ORDER: "sarvam" } });
  const token = await kit.login("9000000001", "111111");
  kit.respond(
    () =>
      new Response(
        JSON.stringify({ audios: [Buffer.from([0xff, 0xf3, 1, 2]).toString("base64")] }),
      ),
  );
  const r = await kit.app.inject({
    method: "POST",
    url: "/api/tts",
    headers: { authorization: `Bearer ${token}` },
    payload: { text: "haan", lang: "hi" },
  });
  assert.equal(r.statusCode, 200);
  assert.equal(r.headers["cache-control"], "private, max-age=86400");
});
