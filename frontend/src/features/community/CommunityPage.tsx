// /community: rates, work, parts, people. Phone: one section at a time behind a sliding switch.
// Web: all sections as cards in two columns. `?s=` picks the section and `?r=` the rates chip.
import { type ComponentType, type ReactNode, useContext, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { loadFailedKey } from "@/api/errors.js";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import VoicePanelJsx from "@/features/voice/web/VoicePanel.jsx";
import MobileShellJsx from "@/layouts/MobileShell.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import WebShell from "@/layouts/WebShell.jsx";
import { Parts, People, Rates, Work } from "./Sections.tsx";
import type { Community, Section } from "./types.ts";
import { useActions, useCommunity, useNote, useTx } from "./useCommunity.ts";
import "./community.css";

const MobileShell = MobileShellJsx as ComponentType<{
  body?: Record<string, string>;
  children?: ReactNode;
}>;
const VoicePanel = VoicePanelJsx as ComponentType<{ screen: string }>;
const NOTICE_KEY = "kk-community-notice";
const SECTIONS: Section[] = ["rates", "work", "parts", "people"];
const MOBILE_BODY = { padding: "0 16px 24px", gap: "14px" };
const WEB_PAGE = { maxWidth: "1360px", width: "100%", margin: "0 auto" };

/** Nothing for the first 150 ms, then still blocks: a fast answer never flashes a skeleton. */
function Skeleton() {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 150);
    return () => clearTimeout(timer);
  }, []);
  if (!late) return null;
  const block = { height: "110px", borderRadius: "12px", background: "var(--surface-subtle)" };
  return (
    <div role="status" aria-busy="true" style={{ display: "grid", gap: "12px" }}>
      <div style={block} />
      <div style={block} />
    </div>
  );
}

/** The one-time "who sees you" notice; a blocked localStorage just shows it each time. */
function Notice() {
  const t = useTx();
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(NOTICE_KEY) === "1";
    } catch {
      return false;
    }
  });
  if (seen) return null;
  return (
    <div className="kk-cm-notice" role="note">
      <span>{t("cm.notice")}</span>
      <button
        type="button"
        className="kk-cm-btn"
        onClick={() => {
          try {
            localStorage.setItem(NOTICE_KEY, "1");
          } catch {
            // private mode: it comes back next visit
          }
          setSeen(true);
        }}
      >
        {t("cm.ok")}
      </button>
    </div>
  );
}

function Switch({
  sections,
  at,
  onPick,
}: {
  sections: Section[];
  at: Section;
  onPick: (s: Section) => void;
}) {
  const t = useTx();
  return (
    <div
      className="kk-cm-seg"
      role="tablist"
      style={{ "--n": sections.length, "--at": sections.indexOf(at) } as React.CSSProperties}
    >
      <i />
      {sections.map((s) => (
        <button key={s} type="button" role="tab" aria-selected={s === at} onClick={() => onPick(s)}>
          {t(`cm.sec.${s}`)}
        </button>
      ))}
    </div>
  );
}

/** What is said here is read as a Community command or question (the say screen "community"): phone through the tab bar's mic, web through the voice panel. No voice loop (a test): nothing. */
function CommunityVoice({ wide }: { wide: boolean }) {
  const voice = useContext(VoiceContext) as {
    setContext?: (c: { screen: string; jobId: null }) => void;
  } | null;
  const setContext = voice?.setContext;
  useEffect(() => {
    if (wide || !setContext) return;
    setContext({ screen: "community", jobId: null });
    return () => setContext({ screen: "jobs", jobId: null });
  }, [wide, setContext]);
  // The wrapper is only as tall as the panel, so the panel's own sticky rule does nothing here: it scrolls with the page.
  return wide && voice ? (
    <div>
      <VoicePanel screen="community" />
    </div>
  ) : null;
}

function Body({ wide }: { wide: boolean }) {
  const t = useTx();
  const [params, setParams] = useSearchParams();
  const q = useCommunity();
  const { note, say } = useNote();
  const acts = useActions(say, {
    ok: {
      free: t("cm.saved"),
      phone: t("cm.saved"),
      post: t("cm.parts.posted"),
      take: t("cm.work.tookNote"),
      have: t("cm.parts.theyCall"),
    },
    conflict: t("cm.conflict"),
  });
  const data: Community | undefined = q.data;
  if (q.isError && !data) {
    return (
      <div className="kk-cm">
        <p role="alert" className="kk-cm-small">
          {t(loadFailedKey(q.error))}
        </p>
        <button
          type="button"
          className="kk-cm-btn"
          data-quiet
          disabled={q.isFetching}
          onClick={() => q.refetch()}
        >
          {t("action.retry")}
        </button>
      </div>
    );
  }
  if (!data) return <Skeleton />;

  const sections = SECTIONS.filter((s) => s !== "work" || data.me.can_offer);
  const asked = params.get("s") as Section | null;
  const at = asked && sections.includes(asked) ? asked : "rates";
  const kind = params.get("r") === "labour" ? "labour" : "parts";
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };
  const rates = <Rates data={data} kind={kind} onKind={(r) => set("r", r)} />;
  const view = {
    rates,
    work: <Work data={data} acts={acts} />,
    parts: <Parts data={data} acts={acts} />,
    people: <People data={data} acts={acts} />,
  };

  return (
    <div className="kk-cm" style={wide ? WEB_PAGE : undefined}>
      <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 600 }}>{t("nav.community")}</h1>
      <p className="kk-cm-sub">{t("cm.sub", { area: data.area, members: data.members })}</p>
      <Notice />
      {wide ? (
        <div className="kk-cm-cols">
          <div className="kk-cm-col">
            {view.rates}
            {view.parts}
          </div>
          <div className="kk-cm-col">
            <CommunityVoice wide />
            {data.me.can_offer ? view.work : null}
            {view.people}
          </div>
        </div>
      ) : (
        <>
          <CommunityVoice wide={false} />
          <Switch sections={sections} at={at} onPick={(s) => set("s", s)} />
          {view[at]}
        </>
      )}
      {note ? (
        <p className="kk-cm-note" role="status">
          {note}
        </p>
      ) : null}
    </div>
  );
}

export default function CommunityPage() {
  return useIsWide() ? (
    <WebShell>
      <Body wide />
    </WebShell>
  ) : (
    <MobileShell body={MOBILE_BODY}>
      <Body wide={false} />
    </MobileShell>
  );
}
