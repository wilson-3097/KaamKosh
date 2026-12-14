type El = HTMLElement | SVGElement;
type Tok = readonly [string, number, string, number?];

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (p: number, a: number, b: number) => cl((p - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const at = (el: HTMLElement, x: number, y: number, extra = "") => {
  el.style.transform = `translate(${x}px,${y}px) ${extra}`;
};
const op = (el: El, v: number) => {
  el.style.opacity = String(v);
};

const TOK: readonly Tok[] = [
  ["fan badla", 0, "1 task"],
  ["parts 700", 1, "₹700", 1],
  ["MCB lagaya", 0, "2 tasks"],
  ["parts 300", 1, "₹1,000", 1],
  ["3000 ka bill", 2, "₹3,000", 1],
  ["1500 mile", 3, "₹1,500", 1],
];
const ZERO = ["0 tasks", "₹0", "₹0", "₹0"];
const PINS = [
  [50, 60, 120],
  [260, 50, 138],
  [70, 260, 128],
  [280, 270, 146],
  [130, 150, 132],
  [196, 160, 178, 1],
];
const CAPS = [
  [
    "He just says it.",
    "“Rathi ji ke yahan fan badla, parts 700. MCB lagaya, parts 300. 3000 ka bill, 1500 mile.”",
  ],
  [
    "It files itself.",
    "Each part of the sentence lands in its own row. Still due and profit are worked out by code, never guessed.",
  ],
  [
    "Read back, then saved.",
    "He hears it once. Four seconds later it is in his book. One word stops it.",
  ],
  [
    "His trade, his area.",
    "Every saved job adds a price. He sees what Andheri East pays, and picks up jobs others could not take.",
  ],
  [
    "What is inside one sentence.",
    "Five layers, pulled apart. The model reads the words; code owns the money.",
  ],
  [
    "He sees his week.",
    "Earned, profit and who still owes him, built from what he said. Point at a day, or just ask.",
  ],
  [
    "Community builds itself.",
    "Every job he speaks adds a price to his area. No forms, no surveys, no names.",
  ],
  [
    "What does his area pay?",
    "He sees the range others nearby pay, and where he stands. Tap a part.",
  ],
  ["Is he charging too little?", "The same list for his own work. He sees where he undercharges."],
  [
    "Work he cannot take finds someone who can.",
    "Salim is busy, so his geyser job reaches Imran. The customer’s name shows only after he takes it.",
  ],
  [
    "Short of a part? He asks.",
    "One sentence reaches every technician nearby. Whoever has it answers.",
  ],
  [
    "He knows who is around.",
    "Trades, who is free today, one tap to call. He says he is free, and the area knows.",
  ],
  [
    "A trade, not a marketplace.",
    "A marketplace is the customer’s app. This one belongs to the worker.",
  ],
] as const;
const WORKH = [130, 150, 140, 160, 146, 78];
const BT = [0.12, 0.3, 0.42, 0.58, 0.72, 0.86];
const DROP = [5, 2, 3];
const Q1 = 0.34;
const Q2 = 0.43;
const Q3 = 0.53;
const Q4 = 0.93;
const PARTS = [
  {
    h: [120, 138, 128, 146, 132, 178],
    a: "Copper wire here: ₹1,500 to ₹1,750",
    b: "You paid ₹1,900. ₹150 over",
    over: 1,
  },
  {
    h: [70, 84, 76, 88, 80, 110],
    a: "MCB 32A here: ₹280 to ₹340",
    b: "You paid ₹400. ₹60 over",
    over: 1,
  },
  {
    h: [96, 120, 104, 126, 112, 110],
    a: "Fan regulator here: ₹400 to ₹520",
    b: "You paid ₹450. In range",
    over: 0,
  },
];
const WHO: readonly (readonly [string, string, number])[] = [
  ["Ravi", "AC, free today", 1],
  ["Salim", "Electrician, busy", 0],
  ["Farhan", "Plumber, free today", 1],
  ["Deepak", "Electrician", 0],
  ["Anita", "Electrician", 0],
  ["Imran", "you", 2],
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EARN = ["1,800", "2,800", "1,200", "3,400", "2,400", "800", "3,000"];
const PROF = ["1,200", "1,900", "800", "2,300", "1,650", "500", "2,000"];
const BH = [90, 140, 60, 170, 120, 40, 150];
const LAY = [
  ["Voice", "Hears Hindi, English or a mix", "var(--oat2)", "var(--forest)"],
  ["Understanding", "A model reads the sentence", "var(--forest3)", "var(--on)"],
  ["Money rules", "Code checks every rupee, asks if unsure", "var(--orange)", "#fff"],
  ["His book", "Job, dues and profit, saved", "var(--oat)", "var(--forest)"],
  ["Community", "The price joins the area range", "var(--leaf)", "var(--forest2)"],
];
const SAY = [
  "Arora ji ka switch board badla, 350 liye",
  "Rathi ji ke yahan fan badla, parts 700",
  "Mehta ji ne 1500 de diye",
  "Kal Bhalla ji ka geyser lagana hai",
];

function cb(x: number, y: number, w: number, d: number, h: number, c: string) {
  return `<div class="cb" style="left:${x}px;top:${y}px;width:${w}px;height:${d}px"><i class="t" style="background:${c};transform:translateZ(${h}px)"></i><i class="f" style="background:${c};height:${h}px"></i><i class="r" style="background:${c};width:${h}px"></i></div>`;
}

export function startLanding(root: HTMLElement): () => void {
  const win = window;
  const off: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(
    t: Window,
    type: K,
    fn: (e: WindowEventMap[K]) => void,
    o?: AddEventListenerOptions,
  ) => {
    t.addEventListener(type, fn, o);
    off.push(() => t.removeEventListener(type, fn));
  };
  const onEl = (t: HTMLElement, type: string, fn: (e: Event) => void) => {
    t.addEventListener(type, fn);
    off.push(() => t.removeEventListener(type, fn));
  };

  let missing = false;
  const $ = <T extends El = HTMLElement>(s: string, from: ParentNode = root): T => {
    const e = from.querySelector<T>(s);
    if (e) return e;
    missing = true;
    return document.createElement("div") as unknown as T;
  };
  const $$ = <T extends El = HTMLElement>(s: string) => [...root.querySelectorAll<T>(s)];
  const reduced = () =>
    typeof win.matchMedia === "function" &&
    win.matchMedia("(prefers-reduced-motion:reduce)").matches;

  $("#wave .wave").innerHTML = Array.from(
    { length: 27 },
    (_, i) =>
      `<i style="height:${16 + ((i * 37) % 54)}px;animation-delay:${-(i * 0.07).toFixed(2)}s"></i>`,
  ).join("");
  $("#toks").innerHTML = TOK.map(
    (t) => `<div class="abs tok${t[3] ? " money" : ""}">${t[0]}</div>`,
  ).join("");
  const toks = $$(".tok");
  const rows = $$(".row[data-r]");
  const rowB = rows.map((r) => $("b", r));
  const calc = $$(".row.calc");
  $("#map").innerHTML = PINS.map((p) => cb(p[0], p[1], 34, 34, 100, "var(--pc)")).join("");
  const pins = $$("#map .cb");
  const pinT = pins.map((p) => $(".t", p));
  const fls = $$(".fl");
  $("#whos").innerHTML = WHO.map(
    (w) =>
      `<div class="abs who${w[2] === 1 ? " free" : w[2] === 2 ? " me" : ""}">${w[0]}<small>${w[1]}</small></div>`,
  ).join("");
  const whos = $$("#whos .who");
  const drops = $$("#drops .who");
  const vcs = $$(".vc");
  let part = 0;
  let barAct = 6;
  $("#ins").innerHTML = BH.map((h, i) => cb(14 + i * 48, 180, 34, 34, h, "var(--pc)")).join("");
  const bars = $$("#ins .cb");
  const barT = bars.map((b) => $(".t", b));
  $("#ex").innerHTML = LAY.map(
    (l) => `<div class="pl" style="background:${l[2]};color:${l[3]}">${l[0]}</div>`,
  ).join("");
  $("#lbls").innerHTML = LAY.map(
    (l) => `<div class="abs lbl"><i></i><div><b>${l[0]}</b><span>${l[1]}</span></div></div>`,
  ).join("");
  const pls = $$(".pl");
  const lbls = $$(".lbl");

  const stage = $("#stage");
  const rig = $("#rig");
  const hero = $("#hero");
  const end = $("#end");
  const inn = $("#in");
  const topBar = $("#top");
  const capEl = $("#cap");
  const capH = $("h2", capEl);
  const capP = $("p", capEl);
  const mic = $("#mic");
  const wave = $("#wave");
  const cardW = $("#cardW");
  const badge = $("#badge");
  const ring = $<SVGElement>("#ring");
  const tick_ = $<SVGElement>("#tick");
  const count = $("#count");
  const savedline = $("#savedline");
  const exW = $("#exW");
  const insW = $("#insW");
  const barLbl = $("#barLbl");
  const stats = $("#stats");
  const statPills = $$("#stats .pill");
  const ask = $("#ask");
  const askPills = $$("#ask .pill");
  const mapW = $("#mapW");
  const info = $("#info");
  const pillA = $("#pillA");
  const pillB = $("#pillB");
  const partsEl = $("#parts");
  const parcel = $("#parcel");
  const job = $("#job");
  const jobBtn = $("button", job);
  const cust = $("#cust");
  const sayB = $("#sayB");
  const ansB = $("#ansB");
  const ripple = $("#ripple");
  const vs = $("#vs");
  const newJob = $("#newJob");
  const pDue = $("#pDue");
  const pJobs = $("#pJobs");
  const meSmall = $("small", whos[5] ?? root);
  const sec = $("#A");
  const barEl = $("#bar");
  const hint = $("#hint");
  const hands = $$(".hand");
  const typed = $("#typed");
  const partBtns = $$("#parts button");
  const navLinks = $$<HTMLElement>("[data-q]");
  if (missing) return () => {};

  let step = -1;
  let mx = 0;
  let my = 0;
  let capT: ReturnType<typeof setTimeout> | undefined;
  let raf = 0;
  let typer: ReturnType<typeof setInterval> | undefined;

  if (!reduced()) {
    let si = 0;
    let ci = SAY[0].length;
    let dir = -1;
    let wait = 40;
    typer = setInterval(() => {
      if (wait > 0) {
        wait--;
        return;
      }
      ci += dir;
      if (ci <= 0) {
        dir = 1;
        si = (si + 1) % SAY.length;
      } else if (ci >= SAY[si].length) {
        dir = -1;
        wait = 40;
      }
      typed.textContent = SAY[si].slice(0, Math.max(0, ci));
    }, 45);
  }

  function frame(p: number, ex: number, ins: number, com: number, q: number) {
    const st = stage;
    const vw = st.clientWidth;
    const vh = st.clientHeight;
    const wide = vw >= 720;
    /* outside */
    const k = ease(seg(p, 0.07, 0.2)) * (1 - ease(seg(p, 0.92, 0.99)));
    const base = Math.min((vh * 0.58) / 580, (vw * 0.56) / 280);
    const rx = vw / 2 + (wide ? lerp(vw * 0.2, 0, k) : 0);
    const ry = vh / 2 + (wide ? 0 : lerp(vh * 0.17, 0, k));
    rig.style.transform = `translate(-50%,-50%) translate(${rx - vw / 2}px,${ry - vh / 2}px) scale(${lerp(base, base * 2.3, k)}) rotateX(${44 * (1 - k) - my * 4}deg) rotateY(${-10 * (1 - k) + mx * 7}deg) rotateZ(${-14 * (1 - k)}deg)`;
    for (const h of hands) op(h, 1 - k);
    op(hero, 1 - seg(p, 0.02, 0.09));
    hero.style.visibility = p > 0.5 ? "hidden" : "visible";
    const e = seg(p, 0.95, 1);
    op(end, e);
    end.style.visibility = p > 0.5 ? "visible" : "hidden";
    const back = p > 0.5;
    newJob.classList.toggle("on", back);
    pDue.textContent = back ? "₹5,700" : "₹4,200";
    pJobs.textContent = back ? "4" : "3";
    fls.forEach((f, i) => {
      const d = +(f.dataset.d ?? 0);
      const x0 = +(f.dataset.x ?? 0) * vw;
      // on a phone the copy owns the top of the screen: the floating things stay in the lower half
      const fy = +(f.dataset.y ?? 0);
      const y0 = (wide ? fy : 0.5 + fy * 0.48) * vh;
      if (f.dataset.note) {
        const u = ease(seg(p, 0.04 + i * 0.025, 0.15 + i * 0.025));
        at(
          f,
          lerp(x0, rx, u) + mx * d * 14 - 60,
          lerp(y0, ry, u) + my * d * 10 - 20,
          `scale(${1 - u}) rotate(${u * 40}deg)`,
        );
        op(f, p > 0.5 ? 0 : 1 - u * u);
      } else {
        const push = k * d;
        at(
          f,
          rx + (x0 - rx) * (1 + push * 1.6) + mx * d * 16 - 30,
          ry + (y0 - ry) * (1 + push * 1.6) + my * d * 12 - 30,
          `scale(${1 + push * 0.8})`,
        );
        op(f, 1 - seg(k, 0.5, 1));
      }
    });
    /* wipe */
    const R = Math.hypot(vw, vh) * (ease(seg(p, 0.15, 0.24)) - ease(seg(p, 0.9, 0.96)));
    inn.style.visibility = R > 1 ? "visible" : "hidden";
    inn.style.clipPath = `circle(${Math.max(0, R)}px at ${rx}px ${ry}px)`;
    /* inside */
    const cx = vw * (wide ? 0.64 : 0.5);
    const micY = vh * (wide ? 0.64 : 0.74);
    const cardY = vh * (wide ? 0.5 : 0.6);
    const mapY = vh * (wide ? 0.56 : 0.62);
    const exOn = ex > 0 && ex < 1;
    const bi = BT.findIndex((b) => com < b);
    const beat = bi < 0 ? 6 : bi;
    const s = q < Q1 ? (p < 0.42 ? 0 : p < 0.62 ? 1 : 2) : q < Q2 ? 4 : q < Q3 ? 5 : 6 + beat;
    topBar.classList.toggle("dark", R > Math.hypot(rx, ry));
    if (s !== step) {
      step = s;
      capEl.classList.add("swap");
      clearTimeout(capT);
      capT = setTimeout(
        () => {
          capH.textContent = CAPS[s][0];
          capP.textContent = CAPS[s][1];
          capEl.classList.remove("swap");
        },
        step < 0 ? 0 : 160,
      );
    }
    const micOut = ease(seg(p, 0.41, 0.47));
    at(
      mic,
      cx,
      micY + micOut * 120,
      `scale(${lerp(0.4, 1, ease(seg(p, 0.2, 0.27))) * (1 - micOut * 0.5)})`,
    );
    op(mic, 1 - micOut);
    at(wave, cx, micY + micOut * 120);
    op(wave, seg(p, 0.24, 0.28) * (1 - micOut));
    /* card */
    const a = ease(seg(p, 0.4, 0.47));
    const f = ease(seg(p, 0.61, 0.67));
    const m = ease(seg(p, 0.74, 0.81));
    const sc = Math.min(1, vw / 380, vh / (wide ? 620 : 760));
    at(
      cardW,
      cx,
      cardY + lerp(90, 0, a) + m * (mapY - cardY),
      `scale(${sc * lerp(0.82, 1, a) * lerp(1, 0.2, m)}) rotateX(${lerp(12, 5, a) * (1 - f) + m * 58}deg) rotateY(${lerp(-30, -12, a) * (1 - f)}deg) rotateZ(${m * 35}deg)`,
    );
    op(cardW, a * (1 - seg(p, 0.79, 0.82)) * (q >= Q1 ? 1 - seg(ex, 0, 0.12) : 1));
    /* tokens */
    const Rr = Math.min(vw * 0.4, wide ? 300 : 210);
    const val = [...ZERO];
    const sr = st.getBoundingClientRect();
    TOK.forEach((t, i) => {
      const ang = ((-164 + i * (148 / 5)) * Math.PI) / 180;
      const u1 = ease(seg(p, 0.25 + i * 0.022, 0.31 + i * 0.022));
      const u2 = ease(seg(p, 0.47 + i * 0.02, 0.55 + i * 0.02));
      const ax = cx + Math.cos(ang) * Rr * (wide ? 1.15 : 1);
      const ay = micY + Math.sin(ang) * Rr * 0.9 - (wide ? 0 : 10);
      const r = rows[t[1]].getBoundingClientRect();
      const tx = r.right - sr.left - 40;
      const ty = r.top - sr.top + r.height / 2;
      const x = lerp(lerp(cx, ax, u1), tx, u2);
      const y =
        lerp(lerp(micY, ay, u1), ty, u2) -
        Math.sin(u2 * Math.PI) * 70 +
        Math.sin(p * 60 + i) * 4 * (1 - u2);
      const w = toks[i].offsetWidth;
      at(
        toks[i],
        x - w / 2,
        y - 20,
        `scale(${u1 * lerp(1, 0.55, u2)}) rotate(${(i % 2 ? 4 : -4) * (1 - u2)}deg)`,
      );
      op(toks[i], u1 > 0 && u2 < 0.97 ? 1 : 0);
      if (u2 >= 0.97) val[t[1]] = t[2];
    });
    rows.forEach((r, i) => {
      const b = rowB[i];
      if (b.textContent !== val[i]) b.textContent = val[i];
      r.classList.toggle("hit", val[i] !== ZERO[i]);
    });
    calc[0].classList.toggle("on", p > 0.585);
    calc[1].classList.toggle("on", p > 0.605);
    /* save */
    const c4 = seg(p, 0.63, 0.7);
    const tk = seg(p, 0.7, 0.73);
    badge.classList.toggle("on", p > 0.625);
    ring.style.strokeDashoffset = String(188.5 * c4);
    count.textContent = tk > 0 ? "" : String(Math.max(1, Math.ceil(4 * (1 - c4))));
    tick_.style.strokeDashoffset = String(40 * (1 - tk));
    savedline.classList.toggle("on", p > 0.715);
    /* exploded view */
    const ecx = vw * (wide ? 0.58 : 0.3);
    const ecy = vh * (wide ? 0.55 : 0.58);
    const esc = wide ? Math.min(1, vh / 780) : 0.5;
    const sp = ease(seg(ex, 0.08, 0.4)) * (1 - ease(seg(ex, 0.82, 0.96)));
    at(exW, ecx, ecy, `scale(${esc}) rotateX(58deg) rotateZ(${lerp(26, 42, ex)}deg)`);
    op(exW, exOn ? seg(ex, 0, 0.1) * (1 - seg(ex, 0.92, 1)) : 0);
    const sr0 = st.getBoundingClientRect();
    const lx = ecx + 190 * esc + (wide ? 30 : 8);
    pls.forEach((pl, i) => {
      pl.style.transform = `translateZ(${(2 - i) * (wide ? 78 : 150) * sp}px)`;
      const r = pl.getBoundingClientRect();
      at(lbls[i], lx, (r.top + r.bottom) / 2 - sr0.top - 20);
      lbls[i].style.maxWidth = `${Math.max(120, vw - lx - 12)}px`;
      lbls[i].classList.toggle("on", exOn && ex > 0.3 + i * 0.06 && ex < 0.8);
    });
    /* insights: 3D week, point at a bar */
    const msc = Math.min(1, vw / 620);
    const insOn = ins > 0 && ins < 1;
    at(
      insW,
      cx,
      mapY,
      `scale(${msc * lerp(0.7, 1, ease(seg(ins, 0, 0.2)))}) rotateX(${58 - my * 6}deg) rotateZ(${lerp(24, 40, ins) + mx * 9}deg)`,
    );
    op(insW, insOn ? seg(ins, 0, 0.12) * (1 - seg(ins, 0.9, 1)) : 0);
    insW.style.pointerEvents = insOn ? "auto" : "none";
    bars.forEach((b, i) => {
      b.style.setProperty("--pc", i === barAct ? "var(--orange)" : "#7fa690");
      b.style.transform = `scale3d(1,1,${Math.max(0.001, ease(seg(ins, 0.1 + i * 0.04, 0.3 + i * 0.04)) * (i === barAct ? 1.14 : 1))})`;
    });
    const br = barT[barAct].getBoundingClientRect();
    barLbl.textContent = `${DAYS[barAct]}: ₹${EARN[barAct]} earned, ₹${PROF[barAct]} profit`;
    at(
      barLbl,
      cl(
        (br.left + br.right) / 2 - sr0.left - barLbl.offsetWidth / 2,
        8,
        vw - barLbl.offsetWidth - 8,
      ),
      br.top - sr0.top - 50,
    );
    barLbl.classList.toggle("on", insOn && ins > 0.44 && ins < 0.9);
    at(stats, cx, vh * (wide ? 0.16 : 0.3), "translateX(-50%)");
    statPills[0]?.classList.toggle("on", insOn && ins > 0.3 && ins < 0.9);
    statPills[1]?.classList.toggle("on", insOn && ins > 0.36 && ins < 0.9);
    at(ask, cx, vh * (wide ? 0.8 : 0.82), "translateX(-50%)");
    askPills[0]?.classList.toggle("on", insOn && ins > 0.58 && ins < 0.9);
    askPills[1]?.classList.toggle("on", insOn && ins > 0.7 && ins < 0.9);
    /* community, seven beats: builds itself, part prices, work prices, job handover, part ask, people, versus */
    const P = PARTS[part];
    const mo = seg(com, 0, 0.04);
    const H = beat === 2 ? WORKH : P.h;
    const over = beat === 2 || P.over;
    const fade = seg(com, 0.86, 0.9);
    at(
      mapW,
      cx,
      mapY,
      `scale(${msc * lerp(0.7, 1, ease(mo)) * lerp(1, 0.8, fade)}) rotateX(${58 - my * 4}deg) rotateZ(${lerp(20, 50, com) + mx * 6}deg)`,
    );
    op(mapW, com > 0 ? mo * (1 - 0.8 * fade) : 0);
    pins.forEach((n, i) => {
      n.style.setProperty("--pc", i === 5 && over ? "var(--orange)" : "#7fa690");
      n.style.transform = `scale3d(1,1,${Math.max(0.001, (ease(seg(com, 0.02 + i * 0.012, 0.08 + i * 0.012)) * H[i]) / 100)})`;
    });
    const top = (i: number): [number, number] => {
      const r = pinT[i].getBoundingClientRect();
      return [(r.left + r.right) / 2 - sr0.left, (r.top + r.bottom) / 2 - sr0.top];
    };
    drops.forEach((d, i) => {
      const t = top(DROP[i]);
      const u = ease(seg(com, 0.03 + i * 0.02, 0.1 + i * 0.02));
      at(d, t[0] - d.offsetWidth / 2, lerp(-60, t[1] - 34, u));
      d.classList.toggle("on", u > 0 && u < 1);
    });
    at(info, cx, vh * (wide ? 0.16 : 0.3), "translateX(-50%)");
    const ta =
      beat === 0
        ? "15 price reports in Andheri East"
        : beat === 2
          ? "Regulator replacement here: ₹250 to ₹350"
          : beat === 5
            ? com > 0.82
              ? "6 technicians, 3 free today"
              : "6 technicians, 2 free today"
            : P.a;
    const tb = beat === 2 ? "You charge ₹150. ₹100 under" : P.b;
    if (pillA.textContent !== ta) pillA.textContent = ta;
    if (pillB.textContent !== tb) pillB.textContent = tb;
    pillB.style.background = over ? "" : "var(--forest3)";
    pillA.classList.toggle(
      "on",
      (beat === 0 && com > 0.08) ||
        (beat === 1 && com > 0.14) ||
        (beat === 2 && com > 0.32) ||
        (beat === 5 && com > 0.74),
    );
    pillB.classList.toggle("on", (beat === 1 && com > 0.17) || (beat === 2 && com > 0.35));
    at(partsEl, cx, vh * (wide ? 0.82 : 0.85), "translateX(-50%)");
    partsEl.classList.toggle("on", beat === 1 && com > 0.13);
    const me = top(5);
    const u = ease(seg(com, 0.46, 0.54));
    const u2 = ease(seg(com, 0.665, 0.705));
    const two = com > 0.6;
    const src = top(two ? 3 : 1);
    const uu = two ? u2 : u;
    at(parcel, lerp(src[0], me[0], uu), lerp(src[1], me[1], uu) - Math.sin(uu * Math.PI) * 120);
    op(parcel, uu > 0 && uu < 1 ? 1 : 0);
    job.style.left = `${cx}px`;
    job.style.top = `${vh * (wide ? 0.8 : 0.83)}px`;
    job.classList.toggle("on", com > 0.43 && com < 0.58);
    const took = com > 0.54;
    if (job.classList.contains("took") !== took) {
      job.classList.toggle("took", took);
      jobBtn.textContent = took ? "You took it" : "I can take it";
      cust.textContent = took ? "Customer: Kamla Verma, Marol" : "Marol, today";
    }
    const fr = top(3);
    const free = com > 0.82;
    const st2 = beat === 5 ? "“Aaj main free hoon”" : "“MCB 32A chahiye”";
    if (sayB.textContent !== st2) sayB.textContent = st2;
    at(sayB, me[0] - sayB.offsetWidth / 2, me[1] - (beat === 5 ? 90 : 50));
    sayB.classList.toggle("on", (com > 0.6 && com < 0.71) || (com > 0.79 && com < 0.86));
    at(ansB, fr[0] - ansB.offsetWidth / 2, fr[1] - 50);
    ansB.classList.toggle("on", com > 0.655 && com < 0.71);
    const rp = seg(com, 0.605, 0.66);
    at(ripple, me[0], me[1], `scale(${0.2 + rp * 9})`);
    op(ripple, rp > 0 && rp < 1 ? 1 - rp : 0);
    whos.forEach((w, i) => {
      const t = top(i);
      at(w, t[0] - w.offsetWidth / 2, t[1] - 46);
      w.classList.toggle("on", beat === 5 && com > 0.73 + i * 0.012);
    });
    const smt = free ? "free today" : "you";
    if (meSmall.textContent !== smt) meSmall.textContent = smt;
    at(vs, cx, vh * (wide ? 0.52 : 0.6), "translate(-50%,-50%)");
    vs.style.visibility = beat === 6 ? "visible" : "hidden";
    vcs.forEach((c, i) => {
      const t = ease(seg(com, 0.88 + i * 0.03, 0.94 + i * 0.03));
      c.style.transform = `rotateY(${(1 - t) * (i ? -80 : 80)}deg) translateZ(${(1 - t) * -120}px)`;
      op(c, t);
    });
  }

  function tick() {
    raf = 0;
    const r = sec.getBoundingClientRect();
    const den = r.height - win.innerHeight;
    const q = den > 0 ? cl(-r.top / den) : 0;
    const p = q < Q1 ? (q / Q1) * 0.74 : q < Q4 ? 0.74 : 0.9 + ((q - Q4) / (1 - Q4)) * 0.1;
    frame(p, seg(q, Q1, Q2), seg(q, Q2, Q3), seg(q, Q3, Q4), q);
    barEl.style.transform = `scaleX(${q})`;
    hint.style.opacity = q > 0.02 ? "0" : "1";
  }
  // Pins and bars ease for 0.5 s, so labels are placed once more after they settle.
  let settle: ReturnType<typeof setTimeout> | undefined;
  const req = () => {
    if (!raf) raf = requestAnimationFrame(tick);
    clearTimeout(settle);
    settle = setTimeout(() => {
      if (!raf) raf = requestAnimationFrame(tick);
    }, 560);
  };

  for (const b of partBtns) {
    onEl(b, "click", () => {
      part = +(b.dataset.p ?? 0);
      for (const x of partBtns) x.setAttribute("aria-pressed", String(x === b));
      req();
    });
  }
  bars.forEach((b, i) => {
    for (const ev of ["pointerenter", "click"]) {
      onEl(b, ev, () => {
        barAct = i;
        req();
      });
    }
  });
  on(win, "scroll", req, { passive: true });
  on(win, "resize", req);
  on(
    win,
    "pointermove",
    (e) => {
      mx = (e.clientX / (win.innerWidth || 1)) * 2 - 1;
      my = (e.clientY / (win.innerHeight || 1)) * 2 - 1;
      req();
    },
    { passive: true },
  );
  for (const a of navLinks) {
    onEl(a, "click", (e) => {
      e.preventDefault();
      win.scrollTo({
        top: sec.offsetTop + +(a.dataset.q ?? 0) * (sec.offsetHeight - win.innerHeight),
        behavior: reduced() ? "auto" : "smooth",
      });
    });
  }
  tick();

  return () => {
    for (const f of off) f();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearInterval(typer);
    clearTimeout(capT);
    clearTimeout(settle);
  };
}
