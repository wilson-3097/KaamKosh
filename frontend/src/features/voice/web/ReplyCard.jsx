import { useEffect, useRef } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { DarkButton } from "@/components/ts/w/dark/DarkButton.jsx";
import {
  FactRow,
  FactRows,
  JobChoiceList,
  JobChoiceRow,
  ReplyCardShell,
  ReplyIconChip,
} from "@/components/ts/w/dark/ReplyParts.jsx";
import { TITLE_ID } from "@/features/voice/shared.js";
import { focusComposer } from "./composerFocus.js";

// web-voice-states S2 to S20, web-salim-history: one reply inside the panel.
const HEAD = { display: "flex", alignItems: "center", gap: "10px" };
const TITLE = { fontSize: "16px", fontWeight: "600", color: "#ffffff" };
const LINE = {
  margin: "0",
  fontSize: "15px",
  lineHeight: "1.5",
  color: "#ffffff",
};
const ACTIONS = { display: "flex", gap: "8px" };
// web-salim-history: the question as heard, above the head.
const HEARD = { display: "flex", gap: "8px", fontSize: "13px", color: "var(--on-shell-muted)" };

const TEXT_FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

/**
 * ReplyCard({ look, onAction, onRow })
 * `look` is replyLook({ platform: "web" }). Head (chip and title), the sentence, the heard line,
 * the fact rows, then either the buttons (the last is primary) or the rows to pick from.
 * A new reply puts the keyboard on its primary button, unless the person is typing.
 */
export default function ReplyCard({ look, onAction, onRow }) {
  const box = useRef(null);
  const key = `${look.id}|${look.title}|${look.line}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for "a new reply"; the look object changes more often than that.
  useEffect(() => {
    if (document.activeElement?.closest?.(TEXT_FIELD)) return;
    const primary = box.current?.querySelector('[data-primary="true"]');
    // A reply with no button (a count, a list) leaves the keyboard with the typist.
    if (primary) primary.focus({ preventScroll: true });
    else focusComposer();
  }, [key]);

  const facts = look.facts ?? [];
  const rows = look.rows ?? [];
  const actions = look.actions ?? [];
  return (
    <ReplyCardShell
      ref={box}
      role="group"
      aria-labelledby={TITLE_ID}
      data-reply={look.id}
      data-panel-body="reply"
    >
      {look.heard ? (
        <div style={HEARD}>
          <Icon name="mic" size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          <span>{look.heard}</span>
        </div>
      ) : null}
      <div style={HEAD}>
        <ReplyIconChip tone={look.tone} icon={look.icon} />
        <span id={TITLE_ID} style={TITLE}>
          {look.title}
        </span>
      </div>
      <p style={LINE}>{look.line}</p>
      {facts.length > 0 ? (
        <FactRows>
          {facts.map((fact) => (
            <FactRow key={fact.key} label={fact.label}>
              {fact.suffix ? `${fact.value} ${fact.suffix}` : fact.value}
            </FactRow>
          ))}
        </FactRows>
      ) : null}
      {rows.length > 0 ? (
        <JobChoiceList>
          {rows.map((row) => (
            <JobChoiceRow
              key={row.key}
              title={row.title}
              subtitle={row.subtitle}
              onClick={() => onRow?.(row)}
            />
          ))}
        </JobChoiceList>
      ) : null}
      {actions.length > 0 ? (
        <div style={ACTIONS}>
          {actions.map((action) => (
            <DarkButton
              key={action.id}
              variant={action.primary ? "primary" : "secondary"}
              icon={action.icon}
              data-action={action.id}
              data-primary={action.primary ? "true" : undefined}
              onClick={() => onAction?.(action.id)}
            >
              {action.label}
            </DarkButton>
          ))}
        </div>
      ) : null}
    </ReplyCardShell>
  );
}
