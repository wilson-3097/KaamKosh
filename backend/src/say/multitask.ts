// Several tasks in one sentence, each with its own cost and maybe its own price, and the job's total charge:
// "fixed fan costed me 500, repaired TV costed me 1000, mixer for 100 and I will charge him 2000".
// The sentence is cut into one part per task; each amount is read as a cost, a price or the job's total from the words
// beside it. Null when the sentence is not of this shape (the older readers then take it); `hold` when it is, but the
// amounts cannot be told apart, so no total is guessed. Every amount is used once: as a cost, a price or the total.
import {
  AND_WORDS,
  CURRENCY,
  DISCOUNT,
  FULL_PAID,
  ITEM_NOISE,
  LOSS_WORDS,
  MONEY_WORDS,
  matchAt,
  PENDING,
  type Phrase,
  phrases,
  RECEIVED,
  RECEIVED_NE,
} from "./lexicon.ts";
import type { Num, Tok } from "./numbers.ts";

type Span = { start: number; end: number };
type Role = "cost" | "total" | "bare" | "paid";
type Part = { n: Num; role: Role; mark: number[] };

export type Multi = {
  costs: { num: Num; span: Span }[];
  /** The amounts of the job: its total, or each task's price when every task has one. */
  priced: Num[];
  items: { description: string; amount: number }[] | null;
  costItems: { description: string; amount: number }[];
  /** Tokens that are only the saying of an amount ("costed me", "I will charge him"). */
  drop: Set<number>;
  hold: boolean;
  /** Money received now, said after tasks each priced with their parts ("he paid 1500"). */
  paid?: number;
};

// What an amount cost the speaker, said after it or before it.
const COST_A = phrases(
  "cost me, costed me, costs me, for parts, for part, for spare parts, for spares, for material, for materials, ke parts, ke part, ka saamaan laga, ka maal laga, ka samaan laga, ka saamaan lagaya, ka maal lagaya, ka aaya, ka aya, ki aayi, ki ayi, ke aaye, ke aye, ka laga, ki lagi, ke lage, mein laga, mein lage, lage, laga, lagi, lag gaye, lag gaya, lag gayi, pade, pada, padi, padhe, ka maal aaya, ka saamaan aaya, ka samaan aaya, ka maal laya, ka maal laaya, ka saamaan laya, ka saamaan laaya, ka maal, ka saamaan, ka samaan, ka part, ka parts, ka kharcha hua, ka kharcha, ka kharch, kharcha hua, kharch hua, kharcha hue, kharcha hui, kharcha aaya, kharcha, kharch, mein aaya, mein aaye, ka kharida, mein kharida, kharida, kharide, cost, costed, spent",
  "का part लगा, के parts लगे, का पार्ट लगा, का सामान लगा, का माल लगा, का आया, की आई, की आयी, के आए, के आये, का लगा, की लगी, के लगे, में लगा, में लगे, लगे, लगा, लगी, लग गए, लग गया, लग गई, पड़े, पड़ा, पड़ी, का माल आया, का सामान आया, का माल, का सामान, का खर्चा, का खर्च, खर्चा हुआ, खर्च हुआ, खर्चा हुए, खर्चा, खर्च, में आया, में आए, खरीदा, खरीदे",
);
const COST_B = phrases(
  "cost me, costed me, costs me, it cost me, it costed me, spent, i spent, kharcha, kharch, saamaan, samaan, maal, parts, part, ka saamaan, ka maal, ka samaan, bought, purchased, parts cost, part cost",
  "खर्चा, खर्च, सामान, माल, का सामान, का माल, मुझे लगे, मुझे खर्चा, खर्च हुआ, पार्ट्स, पार्ट, पार्ट्स कॉस्ट, पार्ट कॉस्ट, पार्टस",
);
// The job's total: "total 2000", "I will charge him 2000", "2000 lunga", "unse 2000 loonga".
const TOTAL_A = phrases(
  "mein baat hui, mein baat hui hai, mein tay hua, mein tay hui, mein deal hui, mein deal hua, lunga, loonga, lungi, loongi, lenge, le lunga, le loonga, le lenge, charge karunga, charge karoonga, charge karungi, charge kiya, charge kiye, charge kar diya, charge kar diye, charged, ka bill, ka total, ka hisaab, bill banega, bill banaunga, bill banaya, total, bill, charge, in total, overall",
  "लूंगा, लूँगा, लूंगी, लेंगे, ले लूंगा, ले लूँगा, चार्ज करूंगा, चार्ज किया, चार्ज किए, का बिल, का टोटल, का हिसाब, बिल बनाऊंगा, बिल बनेगा, टोटल, बिल, चार्ज",
);
const TOTAL_B = phrases(
  "total, kul, overall, bill, charge, charged, charging, will charge, charge him, charge her, charge them, charged him, charged them, charging him, bill him, billed him, quote, quoted, sab milake, sab mila ke, in all, altogether, final, total bill, total charge, kul bill, charge karunga",
  "कुल, टोटल, बिल, चार्ज, उनसे, सब मिलाकर, सब मिला के, कुल बिल",
);
// Fillers that may stand between such a phrase and its number.
const LINKS = new Set(
  "jiske jisme jismein uske ka ke ki ko ne mein me ek around about approx approximately roughly was is of rs rupees rupaye mujhe mera mere meri milake milakar apne apna unse usse unko usko ham hum unhe".split(
    " ",
  ),
);
const DEVA_LINKS = new Set(
  "जिसके जिसमें जिसमे उसके का के की को ने में मुझे मेरा मेरे मेरी मैं मैंने उनसे उससे उनको".split(" "),
);
// Words that are not the name of a task: pronouns, fillers, verbs that only say work was done, the house, hedges.
const NOISE = new Set(
  `he she him her them they it its his their unse usse unko usko unhe unke uske unka uska main mai maine mujhe mera mere meri i me my we hum humne humein hume you aap ne ko se pe par mein me ka ke ki hai hain tha thi the hua hue hui ho gaya gayi gaye kiya kiye kar karna kari diya diye do de ek a an the of for to at on in out and also then phir fir toh to um uh uhh umm hmm matlab basically actually like so well okay ok acha achha haan han yaar bhai boss sir bas wo woh ye yeh went gaya gayi gaye gaya jaake jakar aaya aaye aayi ghar house home yahan wahan shop dukan fixed fix fixing repaired repairing theek thik is are was will would also ji and aur plus tatha with by from this that these those just only about around approx total kul bill charge charged charging cost costed costs spent lagega lagegi hoga hogi lagaya lagaye lagayi lagwaya mine his our your jo wala wali sab saara saare sabka advance abhi mile mila liye liya baaki baki paid received cash upi gpay phonepe paytm online diye diya pending balance udhaar s ll ve d take taking ill kal aaj parson subah shaam raat dopahar baje jiske jisme jismein jiska जिसके जिसमें जिसमे जिसका उसके लगे लगा लगी lage laga lagi`.split(
    /\s+/,
  ),
);
const DEVA_NOISE = new Set(
  "वो ये ने को से पे पर में का के की है हैं था थी थे हुआ हुए हुई हो गया गई गए किया किए कर करना करी दिया दिए दो दे एक और तो मतलब बस मैं मैंने मुझे मेरा मेरे मेरी हम हमने उनसे उससे उनको उसको उनके उसके घर यहाँ वहाँ दुकान ठीक जी भी फिर लिए जो वाला वाली लगेगा".split(
    " ",
  ),
);
const AND = AND_WORDS;
const PAST_CHARGE = phrases(
  "charge kiya, charge kiye, charge kar diya, charged, bill kiya, bill banaya",
  "चार्ज किया, चार्ज किए",
);
const LABOUR_PRE = new Set("labour labor visit visiting service mazdoori majdoori".split(" "));
const LABOUR = new Set(
  "labour labor mazdoori majdoori visit visiting service charges charge कारीगरी मज़दूरी मजदूरी".split(
    " ",
  ),
);
const STOP_AFTER = new Set("for on ke pe par liye mein me".split(" "));
const TIME_WORDS = new Set(
  "din dino ghante ghanta minute baje days day hours hour weeks week hafte hafta inch inches feet watt kg litre ton दिन घंटे घंटा मिनट बजे हफ्ते".split(
    " ",
  ),
);
// A discount, a loss or an estimate beside several tasks cannot be told apart from their amounts: held, never guessed.
const BLOCK = [
  ...DISCOUNT,
  ...LOSS_WORDS,
  ...phrases("estimate, quotation, nuksan", "एस्टीमेट"),
] as Phrase[];
// Money paid or owed ("500 advance liya", "paid 1000 cash", "baaki 500"): read beside the tasks, never as one of them.
const PAY_BEFORE = new Set("advance एडवांस".split(" "));
// "paid 1000 cash": money received that the ledger of the older readers does not read, so it is held
const PAY_UNREAD = new Set("paid received collected deposit took taken gave given only".split(" "));
const PAY_AFTER = new Set("advance एडवांस".split(" "));
const noiseAt = (tokens: Tok[], i: number): number => {
  const norm = tokens[i]?.norm ?? "";
  if (NOISE.has(norm) || DEVA_NOISE.has(norm)) return 1;
  return Math.max(
    matchAt(tokens, i, ITEM_NOISE),
    matchAt(tokens, i, MONEY_WORDS),
    matchAt(tokens, i, CURRENCY),
    matchAt(tokens, i, AND),
  );
};

// "Fan swapped, 1200, parts 700. New MCB, 450, parts 250. He paid 1500.": <task>, <charge>, <parts cost> once per task,
// then who paid how much. The commas cut such a task into clauses, so it is read by the order of its numbers. Null when
// the sentence is not exactly of this shape (the readers below then take it).
const PAID_LEAD = new Set("paid gave received got".split(" "));
const PAYER_OF = new Set(
  "he she they customer unhone usne wo woh ne उन्होंने उन्होने उसने वो वह ने".split(" "),
);
const SPEAKER = new Set("i me main mai maine मैं मैंने".split(" "));
function readPerTask(tokens: Tok[], nums: Num[], remove: Set<number>): Multi | null {
  const k = (nums.length - 1) / 2;
  if (nums.length < 5 || !Number.isInteger(k)) return null;
  if (tokens.some((_, i) => matchAt(tokens, i, BLOCK) > 0)) return null;
  const cur = (n: Num) => matchAt(tokens, n.end, CURRENCY);
  // the received words after an amount ("diye", "advance mila", "cash"): how many tokens they take
  const payTail = (at: number): number => {
    let tail = 0;
    for (; at + tail < tokens.length; ) {
      const len = Math.max(
        matchAt(tokens, at + tail, RECEIVED),
        matchAt(tokens, at + tail, RECEIVED_NE),
        PAY_AFTER.has(tokens[at + tail]?.norm ?? "") ||
          ["cash", "upi", "only", "mila", "mile", "liya", "liye"].includes(
            tokens[at + tail]?.norm ?? "",
          )
          ? 1
          : 0,
      );
      if (len === 0) break;
      tail += len;
    }
    return tail;
  };
  // "he paid 1500", "paid 1,500", "unhone 1500 diye", "usne 1500 de diye": money received, never a task; "I paid" is not.
  // The span it takes, or null.
  const payAt = (pay: Num): Span | null => {
    const before = tokens[pay.start - 1]?.norm ?? "";
    const lead2 = tokens[pay.start - 2]?.norm ?? "";
    const end = pay.end + cur(pay);
    const tail = payTail(end);
    const verbBefore = PAID_LEAD.has(before) && !SPEAKER.has(lead2);
    const subjectBefore = PAYER_OF.has(before) && tail > 0;
    if (!verbBefore && !subjectBefore) return null;
    return { start: pay.start - (verbBefore && PAYER_OF.has(lead2) ? 2 : 1), end: end + tail };
  };
  const read = (list: Num[], from: number, drop: Set<number>) => {
    const dropNum = (n: Num) => {
      for (let i = n.start; i < n.end + cur(n); i++) drop.add(i);
    };
    // the cost word before a number ("parts 700", "parts cost 250", "saamaan 300"): where its saying starts
    const costLead = (n: Num): number => {
      for (let p = n.start - 1; p >= 0 && p >= n.start - 4; p--)
        for (let len = 3; len >= 1; len--)
          if (p - len + 1 >= 0 && matchAt(tokens, p - len + 1, COST_B) === len && p + 1 === n.start)
            return p - len + 1;
      return -1;
    };
    const priced: { name: string; charge: Num; cost: Num }[] = [];
    const costs: Multi["costs"] = [];
    for (let j = 0; j < k; j++) {
      const charge = list[2 * j] as Num;
      const cost = list[2 * j + 1] as Num;
      const lead = costLead(cost);
      if (lead < 0 || costLead(charge) >= 0 || cost.value > charge.value) return null;
      const name = tokens
        .flatMap((t, i) =>
          i >= from && i < charge.start && !remove.has(i) && noiseAt(tokens, i) === 0
            ? [t.text]
            : [],
        )
        .join(" ");
      if (
        name === "" ||
        tokens.slice(charge.end + cur(charge), lead).some((t) => !LINKS.has(t.norm))
      )
        return null;
      dropNum(charge);
      for (let i = lead; i < cost.start; i++) drop.add(i);
      dropNum(cost);
      let end = cost.end + cur(cost);
      const tail = matchAt(tokens, end, COST_A);
      for (let i = 0; i < tail; i++) drop.add(end + i);
      end += tail;
      costs.push({ num: cost, span: { start: lead, end } });
      priced.push({ name, charge, cost });
      from = end;
    }
    return { priced, costs, end: from };
  };
  const drop = new Set<number>();
  let pay = nums[2 * k] as Num;
  let span = payAt(pay);
  let tasks = span && span.end === tokens.length ? read(nums.slice(0, 2 * k), 0, drop) : null;
  if (!tasks) {
    // the payment said first: "Rathi ji, 1500 advance mila. Fan swapped, 1,200, parts 700. ..."
    drop.clear();
    pay = nums[0] as Num;
    const end = pay.end + cur(pay);
    const tail = payTail(end);
    // after the customer's name alone, the received words must say it; after "he paid", they need not
    const named =
      tail > 0 &&
      tokens.slice(0, pay.start).every((_, i) => remove.has(i) || noiseAt(tokens, i) > 0);
    span = payAt(pay) ?? (named ? { start: pay.start, end: end + tail } : null);
    if (!span || tokens[span.end - 1]?.clause === tokens[span.end]?.clause) return null;
    tasks = read(nums.slice(1), span.end, drop);
    if (!tasks || tasks.end !== tokens.length) return null;
  }
  if (!span) return null;
  const { priced, costs } = tasks;
  const total = priced.reduce((s, t) => s + t.charge.value, 0);
  if (pay.value > total) return null;
  for (let i = span.start; i < span.end; i++) drop.add(i);
  return {
    costs,
    priced: nums,
    items: priced.map((t) => ({ description: t.name, amount: t.charge.value })),
    costItems: priced.map((t) => ({ description: t.name, amount: t.cost.value })),
    drop,
    hold: false,
    paid: pay.value,
  };
}

export function readTasks(tokens: Tok[], nums: Num[], remove: Set<number>): Multi | null {
  if (nums.length < 2) return null;
  const perTask = readPerTask(tokens, nums, remove);
  if (perTask) return perTask;
  const hold: Multi = {
    costs: [],
    priced: [],
    items: null,
    costItems: [],
    drop: new Set(),
    hold: true,
  };
  const blocked = tokens.some((_, i) => matchAt(tokens, i, BLOCK) > 0);

  // base parts: a clause, or what an "and" splits off
  const seg: number[] = [];
  let k = 0;
  for (const [i, t] of tokens.entries()) {
    if (i > 0 && t.clause !== tokens[i - 1]?.clause) k++;
    if (matchAt(tokens, i, AND) > 0) {
      k++;
      seg.push(-1);
      k++;
    } else seg.push(k);
  }
  let unread = false;
  const marks = (n: Num): { role: Role; mark: number[] } => {
    const id = seg[n.start];
    const cur = matchAt(tokens, n.end, CURRENCY);
    const e = n.end + cur;
    // an after-phrase that runs into the next amount is that amount's lead ("charged 800 costed me 300")
    const free = (len: number) =>
      !nums.some(
        (x) =>
          x.start > n.end &&
          seg[x.start] === id &&
          (x.start === e + len ||
            (x.start === e + len + 1 && LINKS.has(tokens[e + len]?.norm ?? ""))),
      );
    const after = (list: readonly Phrase[]) => {
      const len = seg[e] === id ? matchAt(tokens, e, list) : 0;
      return len > 0 && free(len) ? len : 0;
    };
    const cost = after(COST_A);
    const total = after(TOTAL_A);
    // a cost word straight before the number is part of its saying too: "fan ka saamaan 500 ka aaya"
    const lead = (list: readonly Phrase[]): number[] => {
      for (let p = n.start - 1; p >= 0 && seg[p] === id; p--) {
        for (let len = 4; len >= 1; len--)
          if (
            p - len + 1 >= 0 &&
            seg[p - len + 1] === id &&
            matchAt(tokens, p - len + 1, list) === len
          )
            return range(p - len + 1, n.start);
        const w = tokens[p]?.norm ?? "";
        if (!(LINKS.has(w) || DEVA_LINKS.has(w) || matchAt(tokens, p, CURRENCY) > 0)) break;
      }
      return [];
    };
    if (cost > 0 && cost >= total)
      return {
        role: "cost",
        mark: [...lead(COST_B), ...Array.from({ length: cost + cur }, (_, j) => n.end + j)],
      };
    if (total > 0)
      return {
        role: "total",
        mark: [...lead(TOTAL_B), ...Array.from({ length: total + cur }, (_, j) => n.end + j)],
      };
    // before the number: the phrase, with fillers between it and the number
    for (let p = n.start - 1; p >= 0 && seg[p] === id; p--) {
      for (const [list, role] of [
        [COST_B, "cost"],
        [TOTAL_B, "total"],
      ] as const)
        for (let len = 4; len >= 1; len--)
          if (
            p - len + 1 >= 0 &&
            seg[p - len + 1] === id &&
            matchAt(tokens, p - len + 1, list) === len
          )
            return role === "total" && LABOUR_PRE.has(tokens[p - len]?.norm ?? "")
              ? { role: "bare", mark: [] }
              : { role, mark: range(p - len + 1, n.start) };
      const w = tokens[p]?.norm ?? "";
      if (!(LINKS.has(w) || DEVA_LINKS.has(w) || matchAt(tokens, p, CURRENCY) > 0)) break;
    }
    const payAfter =
      seg[e] === id ? Math.max(matchAt(tokens, e, RECEIVED), matchAt(tokens, e, PENDING)) : 0;
    if (payAfter > 0 || PAY_AFTER.has(seg[e] === id ? (tokens[e]?.norm ?? "") : ""))
      return { role: "paid", mark: range(n.end, e + Math.max(payAfter, 1)) };
    const pb = tokens[n.start - 1]?.norm ?? "";
    if (
      seg[n.start - 1] === id &&
      (PAY_BEFORE.has(pb) || matchAt(tokens, n.start - 1, PENDING) > 0)
    )
      return { role: "paid", mark: [n.start - 1] };
    if (seg[n.start - 1] === id && PAY_UNREAD.has(pb)) unread = true;
    return { role: "bare", mark: [] };
  };
  const parts: Part[] = nums.map((n) => ({ n, ...marks(n) }));

  // Two numbers in one base part, with no comma between: cut after the first one's words, or before the second's lead.
  const cut = new Set<number>();
  for (let a = 0; a + 1 < parts.length; a++) {
    const p = parts[a] as Part;
    const q = parts[a + 1] as Part;
    if (seg[p.n.start] !== seg[q.n.start]) continue;
    const afterP = Math.max(p.n.end, ...p.mark.filter((x) => x >= p.n.end).map((x) => x + 1));
    const lead = q.mark.filter((x) => x < q.n.start);
    const qLead = lead.length > 0 ? Math.min(...lead) : -1;
    // words between them: a preposition says they still belong to the first
    cut.add(qLead > afterP && STOP_AFTER.has(tokens[afterP]?.norm ?? "") ? qLead : afterP);
  }
  const id2: number[] = [];
  let cur = 0;
  for (const [i, s] of seg.entries()) {
    if (s === -1) {
      cur++;
      id2.push(-1);
      cur++;
      continue;
    }
    if (i > 0 && (seg[i - 1] !== s || cut.has(i))) cur++;
    id2.push(cur);
  }
  const groups = new Map<number, number[]>();
  for (const [i, s] of id2.entries()) if (s >= 0) groups.set(s, [...(groups.get(s) ?? []), i]);
  const used = new Set<number>(parts.flatMap((q) => [...q.mark, ...range(q.n.start, q.n.end)]));
  for (const q of parts)
    for (let j = q.n.end; j < q.n.end + matchAt(tokens, q.n.end, CURRENCY); j++) used.add(j);

  type Task = { idx: number[]; words: number[]; cost: Part[]; bare: Part[]; total: Part[] };
  const tasks: Task[] = [];
  for (const idx of [...groups.values()].sort((x, y) => (x[0] ?? 0) - (y[0] ?? 0))) {
    const words: number[] = [];
    for (let j = 0; j < idx.length; ) {
      const i = idx[j] as number;
      const nz = noiseAt(tokens, i);
      if (used.has(i) || remove.has(i)) j++;
      else if (nz > 0) j += nz;
      else {
        words.push(i);
        j++;
      }
    }
    const mine = parts.filter((q) => idx.includes(q.n.start));
    // a number said by itself that is no sum of money ("2 fans", "10 baje") is not an amount of the job
    const real = mine.filter(
      (q) =>
        q.role !== "paid" &&
        !(
          q.role === "bare" &&
          !q.n.hasCurrencyMark &&
          (q.n.value < 50 || TIME_WORDS.has(tokens[q.n.end]?.norm ?? ""))
        ),
    );
    for (const q of mine)
      if (!real.includes(q)) for (let j = q.n.start; j < q.n.end; j++) used.add(j);
    tasks.push({
      idx,
      words,
      cost: real.filter((q) => q.role === "cost"),
      bare: real.filter((q) => q.role === "bare"),
      total: real.filter((q) => q.role === "total"),
    });
  }
  // Only a sentence of several named tasks with a cost among them is held when its amounts cannot be told apart.
  const fail =
    tasks.filter((t) => t.words.length > 0).length >= 2 && parts.some((q) => q.role === "cost")
      ? hold
      : null;
  const amountsOf = (t: Task) => t.cost.length + t.bare.length + t.total.length;
  // an amount with no task words ("costed me 500", "I will charge him 2000") joins the task beside it
  const named = (t: Task) => t.words.length > 0;
  const totals: Part[] = [];
  const pastCharge = new Map<Part, boolean>();
  const clauseOf = new Map<Part, number>();
  for (const [i, t] of tasks.entries()) {
    if (named(t) || amountsOf(t) === 0) continue;
    if (t.bare.length > 0) return fail;
    for (const q of t.total) {
      totals.push(q);
      pastCharge.set(
        q,
        matchAt(tokens, q.n.end + matchAt(tokens, q.n.end, CURRENCY), PAST_CHARGE) > 0 ||
          q.mark.some((i) => tokens[i]?.norm === "charged"),
      );
      clauseOf.set(q, tokens[q.n.start]?.clause ?? -1);
    }
    for (const q of t.cost) {
      const side = (list: Task[]) => list.find((x) => named(x) && x.cost.length === 0);
      const home = side(tasks.slice(0, i).reverse()) ?? side(tasks.slice(i + 1));
      if (!home) return fail;
      home.cost.push(q);
    }
  }
  const justLabour = (t: Task) => t.words.every((i) => LABOUR.has(tokens[i]?.norm ?? ""));
  let work = tasks.filter((t) => named(t) && amountsOf(t) > 0);
  // "battery 8500 ki aayi, service 500, total 9000": labour with no cost beside it is part of the total (the profit),
  // not a task of its own; its number stays in the text
  const priceSaid = work.some((t) => t.cost.length > 0 && t.bare.length + t.total.length > 0);
  if (totals.length === 1 && !priceSaid)
    work = work.filter((t) => !(t.cost.length === 0 && t.total.length === 0 && justLabour(t)));
  const costed = work.filter((t) => t.cost.length > 0).length;
  // a cost and a total beside one task is the older readers' case; several tasks each with a price said as one
  // ("fan ka bill 800, TV ka bill 1200") are read here too
  const allPriced = work.every(
    (t) => t.cost.length === 0 && t.bare.length === 0 && t.total.length === 1,
  );
  const oneCost =
    work.length === 1 &&
    costed === 1 &&
    totals.length === 1 &&
    work[0]?.bare.length === 0 &&
    work[0]?.total.length === 0;
  if ((work.length < 2 && !oneCost) || (costed === 0 && !allPriced)) return null;
  if (work.some((t) => t.cost.length > 1 || t.bare.length + t.total.length > 1)) return fail;
  // "fan ke 300 lage aur 600 charge kiya, TV ke 800 lage aur 1500 charge kiya": a past charge said in a task's clause
  // is that task's price, when every task has one
  // "fan ke 300 lage aur 600 charge kiya, TV ke 800 lage aur 1500 charge kiya", or one of them with a price of its own:
  // a past charge said in a task's clause is that task's price
  const ownPrice = work.some((t) => t.total.length > 0);
  if (totals.length > 1 || (ownPrice && totals.length > 0)) {
    const homes = totals.map((q) =>
      work.find(
        (t) => t.total.length === 0 && t.idx.some((i) => tokens[i]?.clause === clauseOf.get(q)),
      ),
    );
    if (
      !totals.every((q) => pastCharge.get(q)) ||
      homes.some((h) => h === undefined) ||
      new Set(homes).size !== homes.length
    )
      return fail;
    for (const [i, q] of totals.entries()) (homes[i] as Task).total.push(q);
    totals.length = 0;
  }

  // a price beside a cost of its own task is that task's price; with no cost beside it, it is another cost when the
  // job's total is said, and otherwise it cannot be told
  const priceOf = new Map<Task, Part>();
  const costOf = new Map<Task, Part>();
  for (const t of work) {
    const own = t.bare[0] ?? t.total[0];
    if (t.cost[0]) costOf.set(t, t.cost[0]);
    if (own && (t.cost[0] || t.total[0])) priceOf.set(t, own);
  }
  for (const t of work) {
    const own = t.bare[0];
    if (!own || priceOf.has(t)) continue;
    if (priceOf.size > 0) priceOf.set(t, own);
    else if (justLabour(t))
      return fail; // labour said with no word: its price, or what the helper cost, cannot be told
    else if (totals.length === 1) costOf.set(t, own);
    else return fail;
  }
  const taskName = (t: Task) => t.words.map((i) => tokens[i]?.text ?? "").join(" ");
  const priced = work.filter((t) => priceOf.has(t));
  let items: Multi["items"] = null;
  let pricedNums: Num[];
  const total = totals[0];
  if (priced.length === 0) pricedNums = total ? [total.n] : [];
  else if (priced.length === work.length || !total) {
    // tasks priced one by one: with a total said it must be their sum; with none, the prices are the bill
    const sum = priced.reduce((s, t) => s + (priceOf.get(t) as Part).n.value, 0);
    if (total && total.n.value !== sum) return fail;
    items = priced.map((t) => ({
      description: taskName(t),
      amount: (priceOf.get(t) as Part).n.value,
    }));
    pricedNums = priced.map((t) => (priceOf.get(t) as Part).n);
  } else return fail;

  const paidNums = parts.filter((q) => q.role === "paid").map((q) => q.n);
  // a discount, a loss or an estimate, or a price said task by task with money received too: not guessed
  if (blocked || unread || paidNums.length > 1 || (items && paidNums.length > 0))
    return fail ?? hold;
  pricedNums = [...pricedNums, ...paidNums].sort((a, b) => a.start - b.start);
  const drop = new Set<number>();
  const dropMarks = (q: Part) => {
    for (let j = q.n.start; j < q.n.end + matchAt(tokens, q.n.end, CURRENCY); j++) drop.add(j);
    for (const j of q.mark) drop.add(j);
  };
  const costParts = work.flatMap((t) => (costOf.get(t) ? [costOf.get(t) as Part] : []));
  for (const q of [...costParts, ...priced.map((t) => priceOf.get(t) as Part), ...totals])
    dropMarks(q);
  // an amount said by itself: its whole part is only that saying
  for (const t of tasks) if (!named(t) && amountsOf(t) > 0) for (const i of t.idx) drop.add(i);
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < tokens.length; i++) {
      const w = tokens[i]?.norm ?? "";
      if (
        (LINKS.has(w) || DEVA_LINKS.has(w) || matchAt(tokens, i, AND) > 0 || STOP_AFTER.has(w)) &&
        (drop.has(i - 1) || drop.has(i + 1))
      )
        drop.add(i);
    }
  return {
    costs: costParts.map((q) => ({ num: q.n, span: { start: q.n.start, end: q.n.end } })),
    priced: pricedNums,
    items,
    costItems: work.flatMap((t) => {
      const q = costOf.get(t);
      return q ? [{ description: taskName(t), amount: q.n.value }] : [];
    }),
    drop,
    hold: false,
  };
}

function range(a: number, b: number): number[] {
  return Array.from({ length: b - a }, (_, i) => a + i);
}

// Three or more amounts in one update ("brake 200 lage, pad 300 lage, tyre 400 lage, 3000 liye, 2500 mile"): each
// number gets a role from the words beside it, and the reading stands only when every number has one and they add up
// (costs below the bill, money received not above it, the due the difference). Null otherwise: the older readers answer.
type AmountRole = "cost" | "total" | "paid" | "due" | "taken" | "item" | "owed";
const COST_BEF = phrases(
  "cost me, costed me, costs me, cost, costs, costed, spent, bought, purchased, kharida, kharide, kharcha, kharch, parts cost, part cost, parts mein, parts me, part mein, parts, part, saamaan, samaan, maal",
  "खर्चा, खर्च, सामान, माल, पार्ट्स में, पार्ट्स, पार्ट, पार्ट्स कॉस्ट, पार्ट कॉस्ट, पार्टस",
);
const TOTAL_BEF = phrases(
  "charged, charge, charges, bill diya, bill, total, kul, final",
  "बिल, टोटल, कुल, चार्ज, चार्जड, चार्ज्ड, चार्जेड",
);
const PAID_BEF = phrases(
  "paid, received, got, collected, advance, unhone, usne, mile, mila, he gave, she gave, gave, jama",
  "एडवांस, उन्होंने, उसने, मिले, मिला, ओन्ली पैड, ओनली पैड, ही पैड, ओन्ली पेड",
);
const DUE_BEF = phrases(
  "baaki, baki, balance, remaining, pending, due, rest, bakaya, udhaar, udhar",
  "बाकी, बचा, बकाया, उधार",
);
const TAKEN_BEF = phrases("took, taken, i took", "");
const COST_AFT = phrases(
  "lage, laga, lagi, lagey, lagay, lag gaye, lag gaya, lag gayi, aaya, aayi, ke aaye, ke aye, kharcha hua, kharch hua, kharcha, kharch, kharida, kharide, kharidi, bought, purchased",
  "लगे, लगा, लगी, लग गए, लग गया, खर्चा हुआ, खर्च हुआ, का आया, की आई, के आए, खरीदा, खरीदे, खरीदी",
);
const TOTAL_AFT = phrases(
  "lunga, loonga, lungi, lenge, charge kiya, charge kiye, charge kar diya, bill banaya, bill banaye, bill banayi, bana, bani, banta hai, banaya, bana hai, bill, total, kaam",
  "लूँगा, लूंगा, लूँगी, लूंगी, लेंगे, चार्ज किया, बना, बिल, टोटल, काम",
);
const PAID_AFT = phrases(
  "mile, mila, mil gaye, mil gaya, mil gayi, mil chuke, le chuka hoon, le chuki hoon, le chuke hain, le chuka hun, le chuka, le chuki, le chuke, mile hain, mila hai, diye, diya, de diye, de diya, le liye, le liya, aaye, aa gaye, jama kiya, jama kiye, jama kar diye, jama kar diya, received, paid, got, advance, cash, upi, gpay, online",
  "मिले, मिला, मिल गए, मिल गया, मिल गई, ले चुका हूं, ले चुका हूँ, ले चुका हूँ, ले चुकी हूं, ले चुके हैं, ले चुका, ले चुकी, ले चुके, दिए, दिया, दे दिए, ले लिए, ले लिया, आए, आ गए, जमा किया, जमा किए, एडवांस, कैश, ಬಂತು, ಸಿಕ್ಕಿತು, পেয়েছি, নিয়েছি, வாங்கினேன், கிடைத்தது",
);
const DUE_AFT = phrases(
  "baaki, baki, pending, due, still due, still pending, bacha hai, baaki hai, bakaya, balance, udhaar, udhar",
  "बाकी, बचा, बकाया, उधार, ಬಾಕಿ, বাকি, பாக்கி",
);
// "2000 dena hai unko", "3000 lene hain": the sum still to be paid. It is the bill when no bill is said, else what is due.
const OWED_AFT = phrases(
  "dena hai, dena padega, dene hain, dene hai, lena hai, lena padega, lene hain, lene hai",
  "देना है, देना पड़ेगा, देने हैं, लेना है, लेने हैं",
);
const TAKEN_AFT = phrases("liye, liya, le liya", "लिए, लिया, लिये");
const FILL_BEF = new Set(
  "me her him them it only just now abhi ab will ill is was are of rs rupees rupaye the a to from mujhe ko ne unse usse se jisme jismein jisse जिसमें जिसमे हैं है तो से को ने मुझे".split(
    " ",
  ),
);
const FILL_AFT = new Set(
  "ka ki ke abhi aur bhi rs rupees rupaye hai hain tha का की के रुपये है हैं था".split(" "),
);
// words that are not the name of what a cost was for
const REL = new Set(
  "which jo जो जिसके जिसमें badla badle badli बदला बदले बदली replaced changed gaadi gadi गाड़ी उनका उनकी उसका उसकी jiske nahi nahin matlab sorry plus".split(
    " ",
  ),
);

const endingAt = (tokens: Tok[], p: number, list: readonly Phrase[]): number => {
  for (let len = 4; len >= 1; len--)
    if (p - len + 1 >= 0 && matchAt(tokens, p - len + 1, list) === len) return len;
  return 0;
};

export type AmountRead = {
  multi: Multi;
  bill: Num | null;
  paid: number | null;
  said: Num[];
  retracted: boolean;
};

export function readAmounts(tokens: Tok[], nums: Num[], taken: Set<number>): AmountRead | null {
  if (nums.length < 3) return null;
  if (tokens.some((_, i) => matchAt(tokens, i, BLOCK) > 0)) return null;
  const drop = new Set<number>();
  // "gas 800 lagi, nahi nahi gas 900 lagi": a number taken back by a "nahi" and said again for the same word
  const live = nums.filter((a, k) => {
    const b = nums[k + 1];
    if (!b || tokens[a.start]?.clause === undefined) return true;
    const gap = tokens.slice(a.end, b.start).map((t) => t.norm);
    const same = tokens[a.start - 1]?.norm === tokens[b.start - 1]?.norm;
    if (!same || !gap.some((w) => ["nahi", "nahin", "नहीं", "nhi"].includes(w))) return true;
    for (let i = a.start; i < b.start - 1; i++) drop.add(i);
    return false;
  });
  const clauseOf = (i: number) => tokens[i]?.clause;
  const fill = (i: number, set: Set<string>) => set.has(tokens[i]?.norm ?? "") || taken.has(i);
  type Got = { n: Num; role: AmountRole; words: number[] };
  const got: Got[] = [];
  for (const n of live) {
    const c = clauseOf(n.start);
    const cur = matchAt(tokens, n.end, CURRENCY);
    const prev = tokens[n.start - 1]?.norm ?? "";
    // "parts 200 plus 300 plus 400": the same role as the amount before
    const last = got.at(-1);
    if (prev === "plus" && last && last.role === "cost") {
      got.push({ n, role: "cost", words: [n.start - 1] });
      continue;
    }
    let found: Got | null = null;
    // "I bought the motor for 400": the number after "for" is the cost of what was bought
    if (prev === "for" && tokens[n.start - 1]?.clause === c) {
      for (let p = n.start - 2; p >= 0 && p >= n.start - 5 && clauseOf(p) === c && !found; p--)
        if (["bought", "purchased"].includes(tokens[p]?.norm ?? ""))
          found = { n, role: "cost", words: [p, n.start - 1] };
    }
    // before the number, past a few filler words: paid and due first (they are said with the more particular words)
    for (const [list, role] of [
      [PAID_BEF, "paid"],
      [DUE_BEF, "due"],
      [TOTAL_BEF, "total"],
      [COST_BEF, "cost"],
      [TAKEN_BEF, "taken"],
    ] as const) {
      if (found) break;
      const mid: number[] = [];
      for (let p = n.start - 1, k = 0; p >= 0 && clauseOf(p) === c && k < 5; p--, k++) {
        const len = endingAt(tokens, p, list);
        if (len > 0) {
          found = { n, role, words: [...range(p - len + 1, p + 1), ...mid] };
          break;
        }
        if (!fill(p, FILL_BEF)) break;
        mid.push(p);
      }
    }
    if (!found) {
      // after the number, past "ka", "ki", "rupaye": the first word that says what it was
      let p = n.end + cur;
      const mid = range(n.end, p);
      for (let k = 0; k < 3 && clauseOf(p) === c && !found; k++, p++) {
        for (const [list, role] of [
          [COST_AFT, "cost"],
          [PAID_AFT, "paid"],
          [DUE_AFT, "due"],
          [OWED_AFT, "owed"],
          [TOTAL_AFT, "total"],
          [TAKEN_AFT, "taken"],
        ] as const) {
          const len = matchAt(tokens, p, list);
          if (len > 0) {
            found = { n, role, words: [...mid, ...range(p, p + len)] };
            break;
          }
        }
        if (!found && !FILL_AFT.has(tokens[p]?.norm ?? "")) break;
        mid.push(p);
      }
    }
    if (!found) {
      // "compressor 1500 ka", "filter 150": a thing and its price, nothing else in the part
      const after = n.end + cur;
      const tail =
        FILL_AFT.has(tokens[after]?.norm ?? "") && clauseOf(after) === c ? after + 1 : after;
      const ends = clauseOf(tail) !== c || tail === after;
      const thing = tokens[n.start - 1];
      if (
        ends &&
        thing &&
        thing.clause === c &&
        !NOISE.has(thing.norm) &&
        !DEVA_NOISE.has(thing.norm) &&
        !/\d/.test(thing.norm)
      )
        found = { n, role: "item", words: range(n.end, tail) };
    }
    if (!found) return null;
    got.push(found);
  }

  // an owed sum is the bill unless a bill is said apart from it
  const billSaid = got.some((g) => g.role === "total");
  for (const g of got) if (g.role === "owed") g.role = billSaid ? "due" : "total";
  const of = (r: AmountRole) => got.filter((g) => g.role === r);
  const one = (list: Got[]): Num | null | undefined => {
    const v = new Set(list.map((g) => g.n.value));
    return v.size > 1 ? undefined : (list[0]?.n ?? null);
  };
  const billNum = one(of("total"));
  const paidNum = one(of("paid"));
  const dueNum = one(of("due"));
  if (billNum === undefined || paidNum === undefined || dueNum === undefined) return null;
  // a bare "paid 1000 cash" with no one said to pay and no due beside it: paid by whom? Held for the older readers.
  const SUBJECT = new Set("he she they unhone usne customer ne".split(" "));
  if (
    dueNum === null &&
    of("paid").some(
      (g) =>
        g.words.length === 1 &&
        tokens[g.words[0] as number]?.norm === "paid" &&
        !SUBJECT.has(tokens[(g.words[0] as number) - 1]?.norm ?? ""),
    )
  )
    return null;
  const costs = of("cost");
  let bill = billNum?.value ?? null;
  let paid = paidNum?.value ?? null;
  const fullPaid = tokens.some((_, i) => matchAt(tokens, i, FULL_PAID) > 0);
  let billAt = billNum;
  let paidAt = paidNum;
  // "4000 liye, 3000 mile": the amount taken is the bill when the money received is said apart; beside a bill it is money in
  for (const g of of("taken")) {
    if (bill === null && (paid !== null || fullPaid)) {
      bill = g.n.value;
      billAt = g.n;
    } else if (bill !== null && paid === null) {
      paid = g.n.value;
      paidAt = g.n;
    } else return null;
  }
  if (fullPaid && paid === null && bill !== null) paid = bill;
  const itemSum = of("item").reduce((s, g) => s + g.n.value, 0);
  const costSum = costs.reduce((s, g) => s + g.n.value, 0) + itemSum;
  // priced things that are as much as the bill are its charges (the older readers); less than it, they are what it cost
  if (itemSum > 0 && (bill === null || costSum >= bill)) return null;
  if (bill === null) {
    if (paid !== null || dueNum) return null;
  } else {
    const dueV = dueNum?.value ?? null;
    if (paid === null && dueV !== null) paid = bill - dueV;
    // Chrome adds a digit ('1500 mile' written 15000): more than the bill, one zero too many, is the amount less that zero.
    if (paid !== null && paid > bill && paid % 10 === 0 && paid / 10 <= bill && paid / 10 >= 100)
      paid /= 10;
    if (paid !== null && (paid > bill || paid < 0 || (dueV !== null && paid + dueV !== bill)))
      return null;
    if (costSum > bill) return null;
  }
  if (costSum === 0 && of("item").length === 0) return null;
  const costGot = got
    .filter((g) => g.role === "cost" || g.role === "item")
    .sort((a, b) => a.n.start - b.n.start);
  // what follows the number and only says it: "rupees", "ka", "lage", "mile", "he paid" stays with the pay words
  const trailing = (n: Num): number[] => {
    const c = clauseOf(n.start);
    const out = range(n.end, n.end + matchAt(tokens, n.end, CURRENCY));
    let p = n.end + out.length;
    for (let k = 0; k < 3 && clauseOf(p) === c; k++) {
      const len = Math.max(
        ...[COST_AFT, PAID_AFT, DUE_AFT, OWED_AFT, TOTAL_AFT, TAKEN_AFT].map((l) =>
          matchAt(tokens, p, l),
        ),
      );
      if (len > 0) return [...out, ...range(p, p + len)];
      if (!FILL_AFT.has(tokens[p]?.norm ?? "")) break;
      out.push(p++);
    }
    return out;
  };
  const mark = (g: Got) => {
    for (let i = g.n.start; i < g.n.end; i++) drop.add(i);
    for (const i of [...g.words, ...trailing(g.n)]) drop.add(i);
  };
  for (const g of got) mark(g);
  // the thing a cost was for: the words before its number in its part, else those of the part before
  const nameOf = (g: Got): string => {
    const c = clauseOf(g.n.start);
    // a sentence said with no commas is one part: a name starts after the number before it, never across it
    const from = Math.max(0, ...got.filter((x) => x.n.end <= g.n.start).map((x) => x.n.end));
    const pick = (clause: number | undefined, upto: number) =>
      tokens
        .flatMap((t, i) =>
          t.clause === clause &&
          i >= from &&
          i < upto &&
          !taken.has(i) &&
          !drop.has(i) &&
          !NOISE.has(t.norm) &&
          !DEVA_NOISE.has(t.norm) &&
          !REL.has(t.norm) &&
          !/\d/.test(t.norm)
            ? [t.text]
            : [],
        )
        .join(" ");
    const here = pick(c, g.n.start);
    if (here) return here;
    const before = (c ?? 0) - 1;
    return live.some((x) => clauseOf(x.start) === before) ? "" : pick(before, tokens.length);
  };
  const names = costGot.map(nameOf);
  const named = names.every((x) => x !== "");
  const multi: Multi = {
    costs: costGot.map((g) => ({
      num: g.n,
      span: {
        start: Math.min(g.n.start, ...g.words),
        end: Math.max(g.n.end, ...g.words.map((i) => i + 1)),
      },
    })),
    priced: [],
    items: null,
    costItems:
      named && costGot.length > 1
        ? costGot.map((g, i) => ({ description: names[i] as string, amount: g.n.value }))
        : [],
    drop,
    hold: false,
  };
  const said = [billAt, paidAt, dueNum].filter((x): x is Num => !!x);
  return { multi, bill: billAt ?? null, paid, said, retracted: live.length < nums.length };
}
