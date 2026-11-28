// The query keys of every read, in one place: a page that refreshes a read, and the voice
// provider that invalidates after a save, spell the key the same way.

export const KEYS = {
  jobs: ["jobs"],
  job: (id) => ["job", id],
  summary: ["summary"],
  mywork: ["mywork"],
  passport: (token) => ["passport", token],
  hisaab: (month) => ["hisaab", month ?? "now"],
  chat: ["chat"],
  customer: (id) => ["customer", id],
  health: ["health"],
  trade: ["trade"],
};
