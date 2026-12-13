import { useEffect, useRef, useState } from "react";
import { Popover } from "@/components/ts/Popover.jsx";
import { IconButton } from "@/components/ts/r3/index.ts";
import { LANG_NAMES, useLang, useT } from "@/i18n/index.jsx";
import { canSpeak, speak, unlockAudio } from "@/speech/speak.js";
import type { TimelineItem } from "../../../../../shared/types.ts";

type Heard = Pick<TimelineItem, "id" | "at" | "transcript" | "lang" | "source">;

/** The newest update that was SPOKEN (a typed edit, such as an added part, is not "what you said"). */
export function newestSpoken<T extends Heard>(timeline: T[], heardId?: number | null): T | null {
  // The server names the newest LIVE spoken update (an undone one is never quoted); without it, work it out here.
  if (heardId !== undefined) return timeline.find((u) => u.id === heardId) ?? null;
  const spoken = timeline.filter((u) => u.source !== "typed" && u.transcript?.trim());
  return spoken.reduce<T | null>((best, u) => {
    const a = Date.parse(u.at);
    const b = best ? Date.parse(best.at) : -Infinity;
    return !best || a > b || (a === b && u.id > best.id) ? u : best;
  }, null);
}

export interface HeardLineProps {
  timeline: Heard[];
  /** `JobDetail.heard_id`: the live spoken update to quote (null: none). Left out: the newest spoken in `timeline`. */
  heardId?: number | null;
  /** What was understood, for the "See full" popover (the caller formats the values). */
  fields: { label: string; value: string }[];
}

/** One quiet line: play, the words, and See full (a popover with the fields and "Heard in <language>"). */
export function HeardLine({ timeline, heardId, fields }: HeardLineProps) {
  const t = useT() as (key: string, vars?: Record<string, unknown>) => string;
  const { lang: screen } = useLang();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const [play, setPlay] = useState<"idle" | "playing" | "failed">("idle");
  const current = useRef<ReturnType<typeof speak> | null>(null);
  // Leaving the card stops its voice.
  useEffect(() => () => current.current?.stop(), []);
  const item = newestSpoken(timeline, heardId);
  if (!item) return null;
  const said = item.transcript.trim();
  // With no speech engine there is nothing to play: say so on the button instead of a click that does nothing.
  const playable = canSpeak();
  const toggle = () => {
    if (play === "playing") {
      current.current?.stop();
      return;
    }
    // Inside the click: lets the browser play the voice (a failed unlock changes nothing here).
    unlockAudio()?.catch?.(() => {});
    const mine = speak(said, item.lang ?? screen, { anyVoice: true });
    current.current = mine;
    setPlay("playing");
    // `done` ends the playing state whether the line finished, was stopped, or the browser refused it.
    mine.done.then(
      () => current.current === mine && setPlay("idle"),
      () => current.current === mine && setPlay("failed"),
    );
  };
  return (
    <div
      style={{ position: "relative", display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}
    >
      <IconButton
        icon={play === "playing" ? "square" : play === "failed" ? "triangle-alert" : "play"}
        sm
        aria-label={t(
          !playable
            ? "r3.heard.noplay"
            : play === "playing"
              ? "r3.heard.stop"
              : play === "failed"
                ? "r3.heard.failed"
                : "r3.heard.play",
        )}
        aria-busy={play === "playing" || undefined}
        data-speech-control
        disabled={!playable}
        onClick={toggle}
      />
      <span
        style={{
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        “{said}”
      </span>
      <button
        ref={anchor}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{
          background: "none",
          border: 0,
          color: "var(--neem-text, #0b7a57)",
          font: "inherit",
          fontSize: 13,
          fontWeight: 700,
          cursor: "pointer",
        }}
      >
        {open ? t("r3.heard.less") : t("r3.heard.more")}
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        focusKey={String(open)}
        role="dialog"
        aria-label={t("r3.heard.more")}
        style={{
          position: "absolute",
          top: "100%",
          left: 0,
          right: 0,
          zIndex: 20,
          padding: 16,
          borderRadius: 14,
          background: "var(--card, #fff)",
          border: "1px solid var(--rule, var(--line))",
          boxShadow: "0 8px 24px rgba(0,0,0,.12)",
        }}
      >
        {open && (
          <>
            <p style={{ margin: 0 }}>“{said}”</p>
            {item.lang && (
              <p style={{ margin: "4px 0", fontSize: 13, color: "var(--ink-muted)" }}>
                {t("gap.heard.in", { lang: LANG_NAMES[item.lang] })}
              </p>
            )}
            <dl
              style={{
                margin: 0,
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "4px 12px",
              }}
            >
              {fields.map((f) => (
                <div key={f.label} style={{ display: "contents" }}>
                  <dt style={{ color: "var(--ink-muted)" }}>{f.label}</dt>
                  <dd style={{ margin: 0 }}>{f.value}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              className="kk-btn-reset"
              onClick={() => setOpen(false)}
              style={{
                display: "block",
                marginLeft: "auto",
                minHeight: 44,
                padding: "0 4px",
                fontWeight: 700,
                color: "var(--neem-text, #0b7a57)",
                cursor: "pointer",
              }}
            >
              {t("r3.heard.less")}
            </button>
          </>
        )}
      </Popover>
    </div>
  );
}
