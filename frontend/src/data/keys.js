// The query keys of every read, in one place: a page that refreshes a read, and the voice
// provider that invalidates after a save, spell the key the same way.

import { filterKey } from "@/api/filters.js";

export const KEYS = {
  // `jobs` is the prefix of every list: invalidating it refreshes the filtered ones too.
  jobs: ["jobs"],
  jobsFiltered: (filters) => ["jobs", filterKey(filters)],
  job: (id) => ["job", id],
  summary: ["summary"],
  homeDay: ["homeDay"],
  mywork: ["mywork"],
  passport: (token) => ["passport", token],
  hisaab: (month, span) =>
    span ? ["hisaab", month ?? "now", span.from, span.to] : ["hisaab", month ?? "now"],
  chat: ["chat"],
  community: ["community"],
  communityActions: ["communityActions"],
  communityPerson: (id) => ["community", "person", id],
  customer: (id) => ["customer", id],
  health: ["health"],
  trade: ["trade"],
  hints: (screen) => ["hints", screen],
  brief: ["brief"],
  today: ["today"],
  words: ["words"],
  profile: ["profile"],
  bill: (jobId, kind, lang) => ["bill", jobId, kind, lang ?? "default"],
};
