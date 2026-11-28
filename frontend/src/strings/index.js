// Every file in this folder (except this one and tests) exports `{ hi: {...}, en: {...} }`.
// Keys are namespaced by area: "common.ok", "jobs.empty". Add a file; it is picked up here.
const modules = import.meta.glob(["./*.js", "!./index.js", "!./*.test.js"], { eager: true });

export const STRINGS = { hi: {}, en: {} };
for (const mod of Object.values(modules)) {
  const table = mod.default ?? {};
  Object.assign(STRINGS.hi, table.hi);
  Object.assign(STRINGS.en, table.en);
}
