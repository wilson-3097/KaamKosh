#!/usr/bin/env node
// Writes a .br and a .gz next to every text file of the built web app, so the API can send them as they are
// (@fastify/static preCompressed). Fonts and images are already compressed and are left alone.
//
//   node infra/compress-web.mjs <dir>
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { brotliCompressSync, constants, gzipSync } from "node:zlib";

export const TEXT_EXTENSIONS = [
  ".js",
  ".css",
  ".html",
  ".svg",
  ".json",
  ".webmanifest",
  ".txt",
  ".map",
];

export function isCompressible(file) {
  return TEXT_EXTENSIONS.includes(extname(file).toLowerCase());
}

// Every file under dir, as full paths, in a stable order.
export function listFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFiles(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

// The two compressed forms of a buffer; each is null when it would not be smaller.
export function compressBuffer(buf) {
  const br = brotliCompressSync(buf, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
      [constants.BROTLI_PARAM_SIZE_HINT]: buf.length,
    },
  });
  const gz = gzipSync(buf, { level: 9 });
  return { br: br.length < buf.length ? br : null, gz: gz.length < buf.length ? gz : null };
}

export function compressDir(dir) {
  const stats = { files: 0, before: 0, br: 0 };
  for (const file of listFiles(dir).filter(isCompressible)) {
    const buf = readFileSync(file);
    const { br, gz } = compressBuffer(buf);
    if (br) writeFileSync(`${file}.br`, br);
    if (gz) writeFileSync(`${file}.gz`, gz);
    stats.files += 1;
    stats.before += buf.length;
    stats.br += br ? br.length : buf.length;
  }
  return stats;
}

export function main(argv) {
  const dir = argv[0];
  if (!dir || !existsSync(dir) || !statSync(dir).isDirectory()) {
    console.error(
      `compress-web: folder not found: ${dir ?? "(none given)"}. Usage: node infra/compress-web.mjs <dir>`,
    );
    return 1;
  }
  const s = compressDir(dir);
  console.log(`compress-web: ${s.files} files, ${s.before} bytes before, ${s.br} bytes as br`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
