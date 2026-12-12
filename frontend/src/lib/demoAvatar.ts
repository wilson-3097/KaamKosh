// The three seeded demo people (see features/start/demoRoles.js) by phone; anyone else has no demo avatar.
const url = (id: string) => new URL(`../assets/avatars/${id}.svg`, import.meta.url).href;

const BY_PHONE: Record<string, string> = {
  "9000000001": url("imran"),
  "9000000002": url("meena"),
  "9000000003": url("raju"),
};

export function demoAvatar(phone?: string | null): string | undefined {
  return BY_PHONE[(phone ?? "").replace(/\D/g, "").slice(-10)];
}
