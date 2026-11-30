// Hindi and English: every file in this folder (except this one and tests) exports `{ hi: {...}, en: {...} }`.
// Keys are namespaced by area: "common.ok", "jobs.empty". Add a file; it is picked up here.
// Kannada, Bengali, Tamil, Marathi and Telugu: one flat table per language in ./locales/<code>.js, with the same keys.
// A key a language does not have shows English (see translate in i18n/index.jsx).
const modules = import.meta.glob(["./*.js", "!./index.js", "!./*.test.js"], { eager: true });
const locales = import.meta.glob("./locales/*.js", { eager: true });

export const STRINGS = { hi: {}, en: {}, kn: {}, bn: {}, ta: {}, mr: {}, te: {} };
for (const mod of Object.values(modules)) {
  const table = mod.default ?? {};
  for (const lang of Object.keys(STRINGS)) Object.assign(STRINGS[lang], table[lang]);
}
for (const [file, mod] of Object.entries(locales)) {
  const lang = file.match(/([a-z]+)\.js$/)?.[1];
  if (lang && Object.hasOwn(STRINGS, lang)) Object.assign(STRINGS[lang], mod.default);
}
