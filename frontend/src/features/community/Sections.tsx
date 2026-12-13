import { useState } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { money } from "@/lib/format.js";
import type { Ask, Community, Offer, Person, Profile, Rate } from "./types.ts";
import { type useActions, useProfile, useTx } from "./useCommunity.ts";
import "./community.css";

type Acts = ReturnType<typeof useActions>;
type Props = { data: Community; acts: Acts };

const digits = (phone: string) => phone.replace(/\D/g, "").slice(-10);

/** tel: link for a person; nothing when they hide their number. */
function CallLink({ who, label }: { who: Person; label: string }) {
  if (!who.phone) return null;
  return (
    <a className="kk-cm-btn" data-tint href={`tel:+91${digits(who.phone)}`}>
      <Ic name="message-circle" size={18} />
      {label}
    </a>
  );
}

const Ic = ({ name, size = 20, w = 2 }: { name: string; size?: number; w?: number }) => (
  <Icon name={name} size={size} strokeWidth={w} style={undefined} />
);

/** The 40 px tile at the left of a row. */
function Tile({ icon, tone, children }: { icon?: string; tone?: "warn"; children?: string }) {
  return (
    <span className="kk-cm-ti" data-tone={tone} aria-hidden="true">
      {icon ? <Ic name={icon} /> : children}
    </span>
  );
}

/** Section title with a count chip. */
function Hd({ title, n, children }: { title: string; n?: number; children?: React.ReactNode }) {
  return (
    <div className="kk-cm-hd">
      <span className="kk-cm-hdt">
        <span>{title}</span>
        {n !== undefined ? <span className="kk-cm-count">{n}</span> : null}
      </span>
      {children}
    </div>
  );
}

function Pill({
  tone,
  icon,
  children,
}: {
  tone?: "good" | "warn";
  icon?: string;
  children: string;
}) {
  return (
    <span className="kk-cm-pill" data-tone={tone}>
      {icon ? <Ic name={icon} size={14} w={2.25} /> : null}
      {children}
    </span>
  );
}

/** Band = area range, marker = yours; the scale runs one range-width either side. */
function RateBar({ r }: { r: Rate }) {
  const span = Math.max(1, r.high - r.low);
  const min = r.low - span;
  const pct = (v: number) => Math.min(100, Math.max(0, ((v - min) / (3 * span)) * 100));
  return (
    <div className="kk-cm-bar">
      <i style={{ left: `${pct(r.low)}%`, right: `${100 - pct(r.high)}%` }} />
      {r.yours !== null ? <u style={{ left: `${pct(r.yours)}%` }} /> : null}
    </div>
  );
}

export function Rates({
  data,
  kind,
  onKind,
}: {
  data: Community;
  kind: "parts" | "labour";
  onKind: (kind: "parts" | "labour") => void;
}) {
  const t = useTx();
  const rows = data.rates[kind];
  const verdict = (r: Rate) =>
    r.verdict === "over" ? (
      <Pill tone="warn">{t("cm.rates.over", { amount: money(Math.abs(r.diff)) })}</Pill>
    ) : r.verdict === "under" ? (
      <Pill tone="warn">{t("cm.rates.under", { amount: money(Math.abs(r.diff)) })}</Pill>
    ) : r.verdict === "in" ? (
      <Pill tone="good">{t("cm.rates.in")}</Pill>
    ) : null;
  return (
    <section className="kk-cm-card" aria-label={t("cm.sec.rates")}>
      <div className="kk-cm-chips">
        {(["parts", "labour"] as const).map((k) => (
          <button
            key={k}
            type="button"
            className="kk-cm-chip"
            aria-pressed={kind === k}
            onClick={() => onKind(k)}
          >
            {t(`cm.rates.${k}`)}
          </button>
        ))}
      </div>
      {rows.length === 0 ? <p className="kk-cm-small">{t("cm.rates.empty")}</p> : null}
      {rows.map((r) => (
        <div className="kk-cm-row" key={r.item}>
          <span className="kk-cm-main">{r.item}</span>
          <b className="kk-cm-num">{`${money(r.low)}–${money(r.high)}`}</b>
          {r.yours !== null ? (
            <>
              <span className="kk-cm-small">
                {t(kind === "parts" ? "cm.rates.paid" : "cm.rates.charge", {
                  amount: money(r.yours),
                })}
              </span>
              {verdict(r)}
            </>
          ) : null}
          <RateBar r={r} />
        </div>
      ))}
      <p className="kk-cm-small">{t("cm.rates.note")}</p>
    </section>
  );
}

function OpenOffer({ o, acts }: { o: Offer; acts: Acts }) {
  const t = useTx();
  return (
    <div className="kk-cm-row">
      <Tile icon="wrench" />
      <span className="kk-cm-main">
        <b>{o.text}</b>
        <span className="kk-cm-small">{`${o.area}, ${o.day}, ${o.by.name}, ${o.trade}`}</span>
        {o.taken_by_me && o.customer ? (
          <span className="kk-cm-small">{t("cm.work.customer", { name: o.customer })}</span>
        ) : null}
      </span>
      {o.taken_by_me ? (
        <>
          <Pill tone="good" icon="check">
            {t("cm.work.took")}
          </Pill>
          <span className="kk-cm-wide">
            <CallLink who={o.by} label={t("cm.callName", { name: o.by.name })} />
          </span>
        </>
      ) : (
        <button
          type="button"
          className="kk-cm-btn"
          disabled={acts.take.isPending}
          onClick={() => acts.take.mutate(o.id)}
        >
          {t("cm.work.take")}
        </button>
      )}
    </div>
  );
}

export function Work({ data, acts }: Props) {
  const t = useTx();
  const [picking, setPicking] = useState(false);
  const { me } = data;
  const took = data.offers.filter((o) => o.taken_by_me);
  const open = data.offers.filter((o) => !o.taken_by_me);
  const toOffer = data.my_open_jobs.length; // open jobs of mine that are not offered yet
  if (picking) {
    return (
      <section className="kk-cm-card" aria-label={t("cm.sec.work")}>
        <Hd title={t("cm.work.pick")}>
          <button type="button" className="kk-cm-btn" data-quiet onClick={() => setPicking(false)}>
            {t("cm.back")}
          </button>
        </Hd>
        {data.my_open_jobs.length === 0 ? (
          <p className="kk-cm-small">{t("cm.work.noJobs")}</p>
        ) : null}
        {data.my_open_jobs.map((j) => (
          <div className="kk-cm-row" key={j.job_id}>
            <Tile icon="wrench" />
            <span className="kk-cm-main">
              <b>{j.work}</b>
              <span className="kk-cm-small">{j.customer}</span>
            </span>
            <button
              type="button"
              className="kk-cm-btn"
              disabled={acts.post.isPending}
              onClick={() =>
                acts.post.mutate(
                  { kind: "job_offer", text: j.work, job_id: j.job_id },
                  { onSuccess: () => setPicking(false) },
                )
              }
            >
              {t("cm.next.offer")}
            </button>
          </div>
        ))}
      </section>
    );
  }
  return (
    <>
      <section className="kk-cm-card" data-hi aria-label={t("cm.sec.work")}>
        <div className="kk-cm-hd">
          {toOffer > 0
            ? t("cm.work.today", { n: toOffer })
            : data.my_offers.some((o) => o.status !== "taken")
              ? t("cm.work.offered")
              : t("cm.work.none")}
        </div>
        <div className="kk-cm-chips">
          {data.my_open_jobs.length > 0 ? (
            <button type="button" className="kk-cm-btn" onClick={() => setPicking(true)}>
              {t("cm.work.offer")}
            </button>
          ) : null}
          {/* Someone who took a job today is busy: the "free today" offer is not made. */}
          {took.length === 0 || me.free ? (
            <button
              type="button"
              className="kk-cm-btn"
              data-quiet
              aria-pressed={me.free}
              disabled={acts.free.isPending}
              onClick={() => acts.free.mutate(!me.free)}
            >
              {me.free ? t("cm.work.freeOn") : t("cm.work.free")}
            </button>
          ) : null}
        </div>
      </section>
      {took.length > 0 ? (
        <section className="kk-cm-card">
          <Hd title={t("cm.work.tookTitle")} n={took.length} />
          {took.map((o) => (
            <OpenOffer key={o.id} o={o} acts={acts} />
          ))}
        </section>
      ) : null}
      <section className="kk-cm-card">
        <Hd title={t("cm.work.open")} n={open.length}>
          <Pill>{me.trade}</Pill>
        </Hd>
        {open.length === 0 ? <p className="kk-cm-small">{t("cm.work.noneOpen")}</p> : null}
        {open.map((o) => (
          <OpenOffer key={o.id} o={o} acts={acts} />
        ))}
      </section>
      {data.my_offers.length > 0 ? (
        <section className="kk-cm-card">
          <Hd title={t("cm.work.mine")} n={data.my_offers.length} />
          {data.my_offers.map((o) => (
            <div className="kk-cm-row" key={o.id}>
              <Tile icon="wrench" />
              <span className="kk-cm-main">
                <b>{o.text}</b>
                {o.customer ? <span className="kk-cm-small">{o.customer}</span> : null}
              </span>
              {o.status === "taken" && o.taker ? (
                <>
                  <Pill tone="good" icon="check">
                    {t("cm.work.takenBy", { name: o.taker.name })}
                  </Pill>
                  <span className="kk-cm-wide">
                    <CallLink who={o.taker} label={t("cm.callName", { name: o.taker.name })} />
                  </span>
                </>
              ) : (
                <Pill>{t("cm.work.waiting")}</Pill>
              )}
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}

function PostForm({ ask, acts, onDone }: { ask: boolean; acts: Acts; onDone: () => void }) {
  const t = useTx();
  const [text, setText] = useState("");
  const [price, setPrice] = useState("");
  const submit = () => {
    const clean = text.trim();
    if (!clean) return;
    acts.post.mutate(
      ask
        ? { kind: "part_ask", text: clean }
        : { kind: "part_have", text: clean, ...(price.trim() ? { price_text: price.trim() } : {}) },
      { onSuccess: onDone },
    );
  };
  return (
    <form
      className="kk-cm-card"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Hd title={t(ask ? "cm.parts.ask" : "cm.parts.list")}>
        <button type="button" className="kk-cm-btn" data-quiet onClick={onDone}>
          {t("cm.back")}
        </button>
      </Hd>
      <input
        className="kk-cm-input"
        value={text}
        maxLength={200}
        aria-label={t(ask ? "cm.parts.ask" : "cm.parts.list")}
        placeholder={t(ask ? "cm.parts.askHint" : "cm.parts.listHint")}
        onChange={(e) => setText(e.target.value)}
      />
      {ask ? null : (
        <input
          className="kk-cm-input"
          value={price}
          maxLength={40}
          aria-label={t("cm.parts.price")}
          placeholder={t("cm.parts.price")}
          onChange={(e) => setPrice(e.target.value)}
        />
      )}
      <button type="submit" className="kk-cm-btn" disabled={acts.post.isPending}>
        {t(ask ? "cm.parts.post" : "cm.parts.listIt")}
      </button>
    </form>
  );
}

function AskRow({ a, acts }: { a: Ask; acts: Acts }) {
  const t = useTx();
  const first = a.have[0];
  let action = (
    <button
      type="button"
      className="kk-cm-btn"
      disabled={acts.have.isPending}
      onClick={() => acts.have.mutate(a.id)}
    >
      {t("cm.parts.have")}
    </button>
  );
  if (a.mine) {
    action = first ? (
      <CallLink who={first} label={t("cm.callName", { name: first.name })} />
    ) : (
      <Pill>{t("cm.work.waiting")}</Pill>
    );
  } else if (a.i_have) {
    action = (
      <Pill tone="good" icon="check">
        {t("cm.parts.youHave")}
      </Pill>
    );
  }
  return (
    <div className="kk-cm-row">
      <Tile icon="search" tone="warn" />
      <span className="kk-cm-main">
        <b>{`“${a.text}”`}</b>
        <span className="kk-cm-small">
          {[a.by.name, ...a.have.map((p) => t("cm.parts.hasIt", { name: p.name }))].join(", ")}
        </span>
      </span>
      <span className="kk-cm-wide">{action}</span>
    </div>
  );
}

export function Parts({ data, acts }: Props) {
  const t = useTx();
  const [q, setQ] = useState("");
  const [form, setForm] = useState<"ask" | "list" | null>(null);
  if (form) return <PostForm ask={form === "ask"} acts={acts} onDone={() => setForm(null)} />;
  const needle = q.trim().toLowerCase();
  const hit = (text: string) => text.toLowerCase().includes(needle);
  const parts = data.parts.filter((p) => hit(p.text));
  const asks = data.asks.filter((a) => hit(a.text));
  return (
    <>
      <div className="kk-cm-search">
        <Ic name="search" />
        <input
          className="kk-cm-input"
          type="search"
          value={q}
          aria-label={t("cm.parts.search")}
          placeholder={t("cm.parts.search")}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <section className="kk-cm-card" aria-label={t("cm.parts.near")}>
        <Hd title={t("cm.parts.near")} n={parts.length}>
          <button type="button" className="kk-cm-btn" data-tint onClick={() => setForm("list")}>
            <Ic name="plus" size={18} />
            {t("cm.parts.list")}
          </button>
        </Hd>
        {parts.length === 0 ? <p className="kk-cm-small">{t("cm.parts.none")}</p> : null}
        {parts.map((p) => (
          <div className="kk-cm-row" key={p.id}>
            <Tile icon="package" />
            <span className="kk-cm-main">
              <b>{p.text}</b>
              <span className="kk-cm-small">{`${p.by.name}, ${p.by.area}`}</span>
            </span>
            {p.price_text ? <b className="kk-cm-num kk-cm-price">{p.price_text}</b> : null}
            {p.mine ? (
              <span className="kk-cm-small">{t("cm.parts.yours")}</span>
            ) : (
              <span className="kk-cm-wide">
                <CallLink who={p.by} label={t("cm.call")} />
              </span>
            )}
          </div>
        ))}
      </section>
      <section className="kk-cm-card" aria-label={t("cm.parts.asks")}>
        <Hd title={t("cm.parts.asks")} n={asks.length}>
          <button type="button" className="kk-cm-btn" data-tint onClick={() => setForm("ask")}>
            <Ic name="plus" size={18} />
            {t("cm.parts.ask")}
          </button>
        </Hd>
        {asks.map((a) => (
          <AskRow key={a.id} a={a} acts={acts} />
        ))}
      </section>
    </>
  );
}

function ProfileView({ id, onBack }: { id: number; onBack: () => void }) {
  const t = useTx();
  const q = useProfile(id);
  const p: Profile | undefined = q.data;
  return (
    <section className="kk-cm-card">
      <div className="kk-cm-hd">
        <span>{p?.name ?? ""}</span>
        <button type="button" className="kk-cm-btn" data-quiet onClick={onBack}>
          {t("cm.back")}
        </button>
      </div>
      {p ? (
        <>
          <span className="kk-cm-small">
            {`${p.trade}, ${t("cm.people.since", { since: p.since })}`}
          </span>
          <div className="kk-cm-chips">
            {p.phone ? (
              <>
                <CallLink who={p} label={t("cm.call")} />
                <a
                  className="kk-cm-btn"
                  data-quiet
                  href={`https://wa.me/91${digits(p.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("cm.whatsapp")}
                </a>
              </>
            ) : null}
            <Pill tone={p.free ? "good" : undefined}>
              {t(p.free ? "cm.people.free" : "cm.people.busy")}
            </Pill>
          </div>
          {(
            [
              ["cm.people.mobile", p.phone ?? t("cm.people.hidden")],
              ["cm.people.worksIn", p.area],
              ["cm.people.does", p.does],
              [
                "cm.people.shared",
                t("cm.people.sharedVal", { taken: p.shared.taken, given: p.shared.given }),
              ],
            ] as const
          ).map(([k, v]) => (
            <div className="kk-cm-row" key={k}>
              <span className="kk-cm-small">{t(k)}</span>
              <b>{v}</b>
            </div>
          ))}
          {p.parts.length > 0 ? (
            <>
              <div className="kk-cm-hd">{t("cm.people.parts")}</div>
              {p.parts.map((x) => (
                <div className="kk-cm-row" key={x.id}>
                  <span className="kk-cm-main">{x.text}</span>
                  {x.price_text ? <b className="kk-cm-num">{x.price_text}</b> : null}
                </div>
              ))}
            </>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

export function People({ data, acts }: Props) {
  const t = useTx();
  const [open, setOpen] = useState<number | null>(null);
  if (open !== null) return <ProfileView id={open} onBack={() => setOpen(null)} />;
  return (
    <>
      <section className="kk-cm-card" aria-label={t("cm.sec.people")}>
        {data.people.map((p) => (
          <div className="kk-cm-row" key={p.user_id}>
            <button type="button" className="kk-cm-who" onClick={() => setOpen(p.user_id)}>
              <Tile>{p.name.trim().charAt(0).toUpperCase()}</Tile>
              <span className="kk-cm-main">
                <b>{p.name}</b>
                <span className="kk-cm-small">{`${p.trade}, ${p.area}`}</span>
              </span>
            </button>
            <Pill tone={p.free ? "good" : undefined}>
              {t(p.free ? "cm.people.free" : "cm.people.busy")}
            </Pill>
          </div>
        ))}
      </section>
      <label className="kk-cm-switch">
        <input
          type="checkbox"
          role="switch"
          aria-checked={!data.me.show_phone}
          checked={!data.me.show_phone}
          disabled={acts.phone.isPending}
          onChange={(e) => acts.phone.mutate(!e.target.checked)}
        />
        {t("cm.people.hide")}
      </label>
    </>
  );
}
