// Pieces the manager's and the technician's web Homes share: icons, the timeline row with a tag and an action,
// the "not built yet" pop-up, the head, and the technician's reads. Layout A of docs/design/web-home-A-roles.
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api/index.js";
import type { TechHome, TechRequests } from "@/api/types.js";
import { KEYS } from "@/data/keys.js";
import { REFRESH_MS } from "@/data/queries.js";
import { useT } from "@/i18n/index.jsx";
import { timeLabel } from "@/lib/format.js";
import { useSession } from "@/session/index.jsx";
import { Ic } from "../solo/web/Ic.tsx";
import "./styles.js";

export type T = (key: string, vars?: Record<string, unknown>) => string;
export type Line = { hi: string; en: string } | null;

// Icons the solo Home does not draw (the design's own paths).
const EXTRA = {
  pin: "M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z",
  car: "M5 16V11l2-5h10l2 5v5M3 16h18M7.5 13h.01M16.5 13h.01M5 16v3M19 16v3",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0zM4 21c0-4 3.5-7 8-7s8 3 8 7",
  lock: "M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3",
  pen: "M4 20l4-1L19 8l-3-3L5 16z",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  chev: "M9 6l6 6-6 6",
  x: "M6 6l12 12M18 6L6 18",
} as const;
type Extra = keyof typeof EXTRA;
export function RIc({
  n,
  s = 16,
  w = 2,
}: {
  n: Extra | Parameters<typeof Ic>[0]["n"];
  s?: number;
  w?: number;
}) {
  if (!(n in EXTRA)) return <Ic n={n as never} s={s} w={w} />;
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={EXTRA[n as Extra]} />
    </svg>
  );
}

/** A coloured chip: `v` green, `w` amber, `late` red. */
export function Tag({
  tone,
  icon,
  children,
}: {
  tone: "v" | "w" | "late";
  icon?: Parameters<typeof RIc>[0]["n"];
  children: ReactNode;
}) {
  return (
    <span className={`sh-tag ${tone}`}>
      {icon ? <RIc n={icon} s={12} w={2.25} /> : null}
      {children}
    </span>
  );
}

/** One row of a day timeline: dot, time, title with an optional tag and sub line, and an optional action. */
export function Row({
  i,
  k,
  tm,
  title,
  sub,
  tag,
  act,
  to,
  wrap,
}: {
  i: number;
  k: "ok" | "now" | "next" | "open";
  tm: string;
  title: string;
  sub?: string;
  tag?: ReactNode;
  act?: ReactNode;
  to?: string;
  wrap?: boolean;
}) {
  const dot = k === "ok" ? "ok" : k === "now" ? "now" : k === "next" ? "next" : "plain";
  const text = (
    <>
      <b>{title}</b> {tag}
      {sub ? <div className="sh-sb">{sub}</div> : null}
    </>
  );
  const head = (
    <div className={`rh-ir${wrap ? " wrap" : ""}`}>
      <div>
        {to ? (
          <Link to={to} style={{ color: "inherit", textDecoration: "none", display: "block" }}>
            {text}
          </Link>
        ) : (
          text
        )}
      </div>
      {act}
    </div>
  );
  return (
    <div className={`sh-it sh-in${k === "ok" ? " done" : ""}`} style={{ "--i": i } as never}>
      <span className={`sh-dot ${dot}`}>
        {k === "ok" ? (
          <Ic n="check" s={12} w={3} />
        ) : k === "now" ? (
          <Ic n="bolt" s={12} w={2.5} />
        ) : null}
      </span>
      <small className={`sh-tm${k === "now" || k === "next" ? " g" : ""}`}>{tm}</small>
      {k === "now" || k === "next" ? (
        <div className={`rh-blk ${k === "now" ? "soft" : "edge"}`}>{head}</div>
      ) : (
        head
      )}
    </div>
  );
}

/** "4:30 pm" in the language's words, from "16:30" (a visit time) or an ISO time. */
export function useVisitClock() {
  const t = useT() as T;
  return (value: string) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(value);
    if (!m) {
      const hour = new Date(Date.parse(value) + 5.5 * 3600 * 1000).getUTCHours();
      return t(hour >= 12 ? "rh.time.pm" : "rh.time.am", { t: timeLabel(value as never) });
    }
    const h = Number(m[1]);
    return t(h >= 12 ? "rh.time.pm" : "rh.time.am", { t: `${h % 12 || 12}:${m[2]}` });
  };
}

type Pop = { at: DOMRect; icon: Parameters<typeof RIc>[0]["n"]; title: string; lines: string[] };
/** The "not built yet" pop-up (the design's witty progress): lines move on by themselves, then it stays until closed. */
export function useWitty() {
  const [pop, setPop] = useState<Pop | null>(null);
  const show = (el: HTMLElement, icon: Pop["icon"], title: string, lines: string[]) =>
    setPop({ at: el.getBoundingClientRect(), icon, title, lines });
  return { show, node: pop ? <WittyPop pop={pop} onClose={() => setPop(null)} /> : null };
}

function WittyPop({ pop, onClose }: { pop: Pop; onClose: () => void }) {
  const t = useT() as T;
  const [n, setN] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (n >= pop.lines.length - 1) return undefined;
    const id = setTimeout(() => setN((x) => x + 1), 850);
    return () => clearTimeout(id);
  }, [n, pop.lines.length]);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>("button")?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && onClose();
    document.addEventListener("keydown", key);
    document.addEventListener("mousedown", away);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("mousedown", away);
    };
  }, [onClose]);
  const left = Math.max(12, Math.min(pop.at.left, window.innerWidth - 302));
  const below = pop.at.bottom + 160 < window.innerHeight;
  const top = below ? pop.at.bottom + 8 : Math.max(12, pop.at.top - 160);
  return (
    <div ref={box} className="rh-pop" style={{ left, top }} role="status">
      <button type="button" className="x" aria-label={t("rh.w.close")} onClick={onClose}>
        <RIc n="x" s={14} w={2.25} />
      </button>
      <div className="hd">
        <span className="sh-av a">
          <RIc n={pop.icon} s={15} w={2.25} />
        </span>
        {pop.title}
      </div>
      <div className="pb" aria-hidden="true">
        <i style={{ transform: `scaleX(${(n + 1) / pop.lines.length})` }} />
      </div>
      <div className="st">{pop.lines[n]}</div>
    </div>
  );
}

function usePollMs() {
  const { me } = useSession() as { me: { features?: string[] } | null };
  return (me?.features ?? []).includes("refresh") ? REFRESH_MS : false;
}

// The technician's reads. Under the "summary" key so every save refreshes them (data/mutations.js SAVED_KEYS).
export function useMeHome({ enabled = true } = {}) {
  const refetchInterval = usePollMs();
  return useQuery({
    queryKey: [...KEYS.summary, "meHome"],
    queryFn: () => api.meHome() as Promise<TechHome>,
    enabled,
    refetchInterval,
  });
}
export function useMeRequests({ enabled = true } = {}) {
  const refetchInterval = usePollMs();
  return useQuery({
    queryKey: [...KEYS.summary, "meRequests"],
    queryFn: () => api.meRequests() as Promise<TechRequests>,
    enabled,
    refetchInterval,
  });
}
