// Phase 7: the coverage matrix. Each action is said as a shop says it, by each role that has it, in each script the
// action is commonly said in, and must do what the role is allowed to do: save, answer, or refuse in plain words.
// A cell is one sentence on a fresh sample world. `pre` is said first (a save to take back or correct).
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeTestDb, makeKit } from "../testkit.ts";

after(closeTestDb);

type Role = "solo" | "manager" | "technician";
const LOGIN: Record<Role, [string, string]> = {
  solo: ["9000000001", "111111"],
  manager: ["9000000002", "222222"],
  technician: ["9000000003", "333333"],
};
/** What a cell does: the receipt's status, and the reply when it must say something in particular. */
type Want = { status: "saved" | "answered" | "done" | "failed"; reply?: RegExp };
type Cell = {
  action: string;
  lang: "hinglish" | "english" | "hindi";
  role: Role;
  text: string;
  pre?: string;
  want: Want;
};

// The sample solo shop has no open job: its sentences about one open it first.
const SOLO_OPEN = "naya job Mehta ji ke ghar, fan kharab hai";
const ONLY_MANAGER = /Only the manager can do this/;
const cells: Cell[] = [];
const add = (
  action: string,
  lang: Cell["lang"],
  role: Role,
  text: string,
  want: Want,
  pre?: string,
) => cells.push({ action, lang, role, text, want, ...(pre && { pre }) });

// A sentence per shop: the solo shop is customers only, the team shop is customers with vehicles.
const SAY = {
  newJob: {
    team: {
      hinglish: "naya job Verma ji ki Activa, brake kharab hai",
      english: "new job Verma ji's Activa, brake problem",
      hindi: "नया जॉब वर्मा जी की एक्टिवा, ब्रेक खराब है",
    },
    solo: {
      hinglish: "naya job Bose ji ke ghar, fan kharab hai",
      english: "new job Bose ji's house, fan problem",
      hindi: "नया जॉब बोस जी के घर, पंखा खराब है",
    },
  },
  update: {
    team: {
      hinglish: "Sharma ji ki Swift, brake pad badle, 1500 liye",
      english: "Sharma ji's Swift, changed brake pads, 1500 received",
      hindi: "शर्मा जी की स्विफ्ट, ब्रेक पैड बदले, पंद्रह सौ रुपये लिए",
    },
    solo: {
      hinglish: "Mehta ji ke ghar MCB badli, 350 liye",
      english: "Mehta ji changed MCB, 350 rupees received",
      hindi: "मेहता जी के घर एमसीबी बदली, तीन सौ पचास रुपये लिए",
    },
  },
  complete: {
    team: {
      hinglish: "Sharma ji ki Swift ka kaam ho gaya",
      english: "Sharma ji's Swift work is complete",
      hindi: "शर्मा जी की स्विफ्ट का काम हो गया",
    },
    solo: {
      hinglish: "Mehta ji ka kaam ho gaya",
      english: "Mehta ji's work is complete",
      hindi: "मेहता जी का काम हो गया",
    },
  },
  status: {
    team: {
      hinglish: "Sharma ji ki Swift ka kya hua",
      english: "what is the status of Sharma ji's Swift",
      hindi: "शर्मा जी की स्विफ्ट का क्या हुआ",
    },
    solo: {
      hinglish: "Mehta ji ka kya hua",
      english: "what is the status of Mehta ji's job",
      hindi: "मेहता जी का क्या हुआ",
    },
  },
} as const;

const SHOPS: [Role, "team" | "solo"][] = [
  ["solo", "solo"],
  ["manager", "team"],
  ["technician", "team"],
];
for (const [role, shop] of SHOPS) {
  for (const lang of ["hinglish", "english", "hindi"] as const) {
    add("new job", lang, role, SAY.newJob[shop][lang], { status: "saved" });
    add("update with money", lang, role, SAY.update[shop][lang], { status: "saved" });
    add("complete", lang, role, SAY.complete[shop][lang], { status: "saved" });
    add("ask status", lang, role, SAY.status[shop][lang], { status: "answered" });
  }
}

// Hinglish only below: each is said the way the shop says it.
const team = (text: string) => text;
for (const [role, shop] of SHOPS) {
  const u = SAY.update[shop].hinglish;
  add("undo", "hinglish", role, "undo", { status: "done", reply: /./ }, u);
  add("correct the amount", "hinglish", role, "nahi, barah sau", { status: "saved" }, u);
  add("count", "hinglish", role, "kitne job baaki hain", { status: "answered" });
  add("today", "hinglish", role, "aaj kya hua", { status: "answered" });
  add("own work", "hinglish", role, "mera aaj ka kaam", { status: "answered" });
  add(
    "history",
    "hinglish",
    role,
    shop === "team" ? team("Sharma ji ki Swift ka history dikhao") : "Mehta ji ka history dikhao",
    { status: "answered" },
  );
}
// a due day is anyone's to set
add("due day", "hinglish", "manager", "Sharma ji ki Swift kal tak deni hai", { status: "saved" });
add("due day", "hinglish", "technician", "Sharma ji ki Swift kal tak deni hai", {
  status: "saved",
});
add(
  "due day",
  "hinglish",
  "solo",
  "Mehta ji ka kaam kal tak dena hai",
  { status: "saved" },
  SOLO_OPEN,
);
// handing a job over: a manager gives it to anyone; a technician only to themselves
add("assign to another", "hinglish", "manager", "Sharma ji ki Swift Raju ko do", {
  status: "saved",
});
add("assign to myself", "hinglish", "technician", "Sharma ji ki Swift mujhe do", {
  status: "saved",
});
// a customer's phone and place are the owner's and the manager's
for (const [role, text] of [
  ["manager", "Sharma ji ka number 9876543210 hai"],
  ["solo", "Mehta ji ka number 9876543210 hai"],
] as const)
  add("edit a phone", "hinglish", role, text, { status: "saved" });
add("edit a phone", "hinglish", "technician", "Sharma ji ka number 9876543210 hai", {
  status: "failed",
  reply: ONLY_MANAGER,
});
add("edit a place", "hinglish", "manager", "Sharma ji ki jagah Rohini hai", { status: "saved" });
add("edit a place", "hinglish", "technician", "Sharma ji ki jagah Rohini hai", {
  status: "failed",
  reply: ONLY_MANAGER,
});
// removing a job is not a technician's
add("remove a job", "hinglish", "manager", "Sharma ji ki Swift ka job galti se bana, hata do", {
  status: "done",
});
add(
  "remove a job",
  "hinglish",
  "solo",
  "Mehta ji ka job galti se bana, hata do",
  { status: "done" },
  SOLO_OPEN,
);
add("remove a job", "hinglish", "technician", "Sharma ji ki Swift ka job galti se bana, hata do", {
  status: "failed",
  reply: ONLY_MANAGER,
});
// the accounts are the owner's and the manager's
add("accounts question", "hinglish", "manager", "is mahine kitna kamaya", { status: "answered" });
add("accounts question", "hinglish", "solo", "is mahine kitna kamaya", { status: "answered" });
add("accounts question", "hinglish", "technician", "is mahine kitna kamaya", {
  status: "failed",
  reply: /Only the manager can see the accounts/,
});

for (const c of cells) {
  test(`matrix: ${c.action} · ${c.lang} · ${c.role}`, async () => {
    const kit = await makeKit();
    const token = await kit.login(...LOGIN[c.role]);
    if (c.pre) await kit.say(token, { text: c.pre });
    const r = await kit.say(token, { text: c.text });
    const got = r.receipt?.status;
    assert.equal(got, c.want.status, `${c.text} → ${r.reply?.en}`);
    if (c.want.reply) assert.match(r.reply?.en ?? "", c.want.reply, c.text);
  });
}
