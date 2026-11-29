import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import { compressBuffer, compressDir, isCompressible, listFiles } from "./compress-web.mjs";

test("only text files are compressible", () => {
  for (const f of [
    "a.js",
    "a.CSS",
    "i.html",
    "x.svg",
    "m.webmanifest",
    "a.js.map",
    "t.txt",
    "d.json",
  ])
    assert.ok(isCompressible(f), f);
  for (const f of ["a.woff2", "a.png", "a.jpg", "a.br", "a.gz"]) assert.ok(!isCompressible(f), f);
});

test("a buffer round-trips, and a form that is not smaller is dropped", () => {
  const text = Buffer.from("hello hello hello hello hello hello hello hello");
  const { br, gz } = compressBuffer(text);
  assert.equal(brotliDecompressSync(br).toString(), text.toString());
  assert.equal(gunzipSync(gz).toString(), text.toString());
  assert.deepEqual(compressBuffer(Buffer.from("a")), { br: null, gz: null });
});

test("a folder gets .br and .gz for text files only", () => {
  const dir = mkdtempSync(join(tmpdir(), "kk-cw-"));
  mkdirSync(join(dir, "assets"));
  const text = "console.log('x');\n".repeat(50);
  writeFileSync(join(dir, "assets", "a.js"), text);
  writeFileSync(join(dir, "tiny.txt"), "a");
  writeFileSync(join(dir, "font.woff2"), text);
  const s = compressDir(dir);
  assert.ok(existsSync(join(dir, "assets", "a.js.br")));
  assert.ok(existsSync(join(dir, "assets", "a.js.gz")));
  assert.ok(!existsSync(join(dir, "tiny.txt.br")));
  assert.ok(!existsSync(join(dir, "font.woff2.br")));
  assert.equal(s.files, 2);
  assert.ok(s.br < s.before);
  assert.ok(listFiles(dir).length > 3);
});

test("a missing folder exits non-zero with a message", () => {
  const r = spawnSync(
    process.execPath,
    [new URL("./compress-web.mjs", import.meta.url).pathname, "/no/such/dir"],
    {
      encoding: "utf8",
    },
  );
  assert.equal(r.status, 1);
  assert.match(r.stderr, /folder not found/);
});
