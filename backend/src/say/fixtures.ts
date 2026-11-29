// Hand-written ParseCtx for each shop of the sample world (design 10), so parser tests need no database.
// Entries are most recently active first, as the real list is.
import type { ParseCtx, RefEntry } from "./types.ts";

const entry = (
  ref: string,
  customer: string,
  customer_spoken: string,
  vehicle: string | null,
  vehicle_spoken: string | null,
  plate_last4: string | null,
  job_number: number | null,
  status: RefEntry["status"],
  place: string | null = null,
  aliases: { customer?: string[]; vehicle?: string[] } = {},
): RefEntry => ({
  ref,
  customer,
  customer_spoken,
  place,
  vehicle,
  vehicle_spoken,
  customer_aliases: aliases.customer ?? [],
  vehicle_aliases: aliases.vehicle ?? [],
  plate_last4,
  job_number,
  status,
});

/** The refs the tests name. Vehicle entries are "v", customers with no machine "c". */
export const REF = {
  swift: "v1",
  wagonr: "v2",
  splendor: "v3",
  i20: "v4",
  pulsar: "v5",
  alto: "v6",
  bolero: "v7",
  dzire: "v8",
  access: "v9",
  activa: "v10",
  sharmaSolo: "c1",
  guptaSolo: "c2",
} as const;

/** Meena Service Centre. 141 is Sharma ji's Swift (new), 140 his WagonR; Verma ji's Activa has no open job. */
export const TEAM_CTX: ParseCtx = {
  shopKind: "team",
  onJobPage: false,
  entries: [
    entry("v1", "Sharma ji", "शर्मा जी", "Swift", "स्विफ्ट", "1234", 141, "new"),
    entry("v2", "Sharma ji", "शर्मा जी", "WagonR", "वैगन आर", "4321", 140, "in_progress"),
    entry("v3", "Khan sahab", "खान साहब", "Splendor", "स्प्लेंडर", "2468", 139, "waiting_parts"),
    entry("v4", "Iyer ji", "अय्यर जी", "i20", "आई ट्वेंटी", "7788", 138, "waiting_parts"),
    entry("v5", "Joshi ji", "जोशी जी", "Pulsar", "पल्सर", "9090", 137, "waiting_parts"),
    entry("v6", "Patel ji", "पटेल जी", "Alto", "ऑल्टो", "3141", 136, "in_progress"),
    entry("v7", "Singh ji", "सिंह जी", "Bolero", "बोलेरो", "5566", 135, "in_progress"),
    entry("v8", "Dubey ji", "दुबे जी", "Dzire", "डिज़ायर", "6021", 133, "completed"),
    entry("v9", "Thomas ji", "थॉमस जी", "Access", "एक्सेस", "8810", 134, "completed"),
    entry("v10", "Verma ji", "वर्मा जी", "Activa", "एक्टिवा", "5678", null, null),
  ],
  members: [
    { name: "Meena", name_spoken: "मीना" },
    { name: "Raju", name_spoken: "राजू" },
    { name: "Salim", name_spoken: "सलीम" },
    { name: "Deepak", name_spoken: "दीपक" },
  ],
  jobNumbers: Array.from({ length: 25 }, (_, i) => 117 + i),
};

/** Imran, electrician: customers only, no machines. Sharma ji is at Sector 12, Gupta ji at the shop. */
export const SOLO_CTX: ParseCtx = {
  shopKind: "solo",
  onJobPage: false,
  entries: [
    entry("c1", "Sharma ji", "शर्मा जी", null, null, null, null, null, "Sector 12"),
    entry("c2", "Gupta ji", "गुप्ता जी", null, null, null, null, null, "dukaan"),
    entry("c3", "Mehta ji", "मेहता जी", null, null, null, null, null),
    entry("c4", "Yadav ji", "यादव जी", null, null, null, null, null),
    entry("c5", "Bose ji", "बोस जी", null, null, null, null, null),
    entry("c6", "Nair ji", "नायर जी", null, null, null, null, null),
    entry("c7", "Rao ji", "राव जी", null, null, null, null, null),
  ],
  members: [{ name: "Imran", name_spoken: "इमरान" }],
  jobNumbers: Array.from({ length: 12 }, (_, i) => 1 + i),
};

/** The same shop with a job page open. */
export const onPage = (ctx: ParseCtx): ParseCtx => ({ ...ctx, onJobPage: true });
