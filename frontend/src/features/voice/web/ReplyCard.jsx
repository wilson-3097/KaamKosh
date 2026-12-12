import { Fragment, useEffect, useRef } from "react";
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
import ReadbackStatus from "@/features/voice/ReadbackStatus.jsx";
import { TITLE_ID, useReadback } from "@/features/voice/shared.js";
import { useT } from "@/i18n/index.jsx";
import { focusComposer } from "./composerFocus.js";
import HeardBox from "./HeardBox.jsx";
import { LangChip } from "./LangChip.jsx";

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

// en-gap-web-states: what sits under the black card (changes, the quiet warning, the reply note,
// "Wrong language?", the next chips).
const CHANGES = {
  display: "flex",
  flexDirection: "column",
  borderTop: "1px solid var(--shell-line)",
};
const CHANGE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  padding: "8px 0",
  borderBottom: "1px solid var(--shell-line)",
  fontSize: "14px",
};
const CHANGE_LABEL = { flex: "none", width: "80px", color: "var(--on-shell-muted)" };
const BEFORE = { textDecoration: "line-through", color: "var(--ink-subtle-dark)" };
const AFTER = { fontWeight: "600", color: "#ffffff" };
const WARNING = {
  display: "inline-flex",
  alignItems: "flex-start",
  gap: "6px",
  fontSize: "13px",
  lineHeight: "1.4",
  color: "var(--data-yellow)",
};
const NOTE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "12px",
  color: "var(--on-shell-muted)",
};
const WRONG = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
};
const WRONG_TEXT = { fontSize: "13px", color: "var(--on-shell-muted)" };
const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px" };
const NEXT = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 12px",
  borderRadius: "999px",
  border: "1px solid var(--primary-dark-line)",
  background: "var(--primary-dark-soft)",
  color: "var(--primary-dark-text)",
  fontFamily: "inherit",
  fontSize: "13px",
  fontWeight: "500",
  cursor: "pointer",
};

const TEXT_FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';

// The server sends a label and no icon for a next chip: the icon is chosen by what the chip does.
const CHIP_ICON = {
  open_job: "chevron-right",
  open_chat: "message-circle",
  choose: "check",
  ask_manager: "user",
};
const SAY_ICONS = [
  [/bill|bhej/i, "send"],
  [/yaad|remind|reminder/i, "clock"],
  [/paisa|mil |mila|received|liye|jama/i, "check"],
];
/** The icon of a next chip: by action, and for "say" by the words of the sentence it sends. */
export function chipIcon(chip) {
  if (chip.action !== "say") return CHIP_ICON[chip.action] ?? "send";
  const probe = `${chip.text ?? ""} ${chip.label ?? ""}`;
  return SAY_ICONS.find(([pattern]) => pattern.test(probe))?.[1] ?? "send";
}

/** Before and after in one fact row: the old value struck out, then the new one. */
function beforeAfter(change, strike) {
  if (!change.before) return change.after;
  return (
    <>
      {strike ? <s style={{ opacity: ".6" }}>{change.before}</s> : change.before}
      {` → ${change.after}`}
    </>
  );
}

/**
 * ReplyCard({ look, onAction, onRow, onChip, onChangeLang, langName })
 * `look` is replyLook({ platform: "web" }). Head (chip and title), the sentence, the heard line,
 * the fact rows, then either the buttons (the last is primary) or the rows to pick from.
 * A new reply puts the keyboard on its primary button, unless the person is typing.
 */
export default function ReplyCard({ look, onAction, onRow, onChip, onChangeLang }) {
  const box = useRef(null);
  const readback = useReadback();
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
  const changes = look.changes ?? [];
  // A discount and a schedule show before and after in the card; a correction under it, struck out.
  const inCard = look.id === "discount" || look.id === "schedule";
  const under = !inCard && look.id !== "edit_field" ? changes : [];
  const itemRows = look.itemRows ?? [];
  const moneyRows = look.moneyRows ?? [];
  const bill = itemRows.length > 0;
  const warnings = look.warnings ?? [];
  const nextChips = look.nextChips ?? [];
  return (
    <Fragment>
      <HeardBox heard={look.heardSpans} label={look.heardLabel} />
      <ReplyCardShell
        ref={box}
        role="group"
        aria-labelledby={TITLE_ID}
        data-reply={look.id}
        data-panel-body="reply"
      >
        {look.heard && !look.heardSpans ? (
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
        <ReadbackStatus readback={readback} style={{ color: "#ffffff" }} />
        {bill ? (
          <FactRows>
            {itemRows.map((row) => (
              <FactRow key={row.key} label={row.label}>
                {row.value}
              </FactRow>
            ))}
            {moneyRows.map((row) => (
              <FactRow key={row.key} label={row.label}>
                {row.key === "due" ? (
                  <span style={{ color: "var(--data-yellow)" }}>{row.value}</span>
                ) : (
                  row.value
                )}
              </FactRow>
            ))}
          </FactRows>
        ) : facts.length > 0 || (inCard && changes.length > 0) ? (
          <FactRows>
            {facts.map((fact) => (
              <FactRow key={fact.key} label={fact.label}>
                {fact.suffix ? `${fact.value} ${fact.suffix}` : fact.value}
              </FactRow>
            ))}
            {inCard
              ? changes.map((change) => (
                  <FactRow key={change.key} label={change.label}>
                    {beforeAfter(change, look.id === "discount")}
                  </FactRow>
                ))
              : null}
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
      {under.length > 0 ? (
        <div style={CHANGES} data-part="changes">
          {under.map((change) => (
            <div key={change.key} style={CHANGE}>
              <span style={CHANGE_LABEL}>{change.label}</span>
              {change.before ? (
                <>
                  <span style={BEFORE}>{change.before}</span>
                  <Icon
                    name="chevron-right"
                    size={14}
                    stroke="var(--on-shell-muted)"
                    strokeWidth={1.75}
                  />
                </>
              ) : null}
              <span style={AFTER}>{change.after}</span>
            </div>
          ))}
        </div>
      ) : null}
      {warnings.map((warning) => (
        <span key={`${warning.code}-${warning.text}`} data-part="warning" style={WARNING}>
          <Icon name="triangle-alert" size={14} stroke="var(--data-yellow)" strokeWidth={2} />
          <span>{warning.text}</span>
        </span>
      ))}
      {look.replyNote ? (
        <span data-part="reply-note" style={NOTE}>
          <Icon name="languages" size={14} stroke="var(--on-shell-muted)" strokeWidth={1.75} />
          {look.replyNote}
        </span>
      ) : null}
      {look.wrongLang ? <WrongLang look={look} onChangeLang={onChangeLang} /> : null}
      {nextChips.length > 0 ? (
        <div style={CHIPS} data-part="next-chips">
          {nextChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              data-next={chip.action}
              className="kk-hover-dark"
              style={NEXT}
              onClick={() => onChip?.(chip)}
            >
              <Icon
                name={chipIcon(chip)}
                size={14}
                stroke="var(--primary-dark-text)"
                strokeWidth={2}
              />
              {chip.label}
            </button>
          ))}
        </div>
      ) : null}
    </Fragment>
  );
}

/** "Wrong language? Change it here" and the chip that opens the picker. */
function WrongLang({ look, onChangeLang }) {
  const t = useT();
  return (
    <div style={WRONG} data-part="wrong-lang">
      <span style={WRONG_TEXT}>{t("gap.wrongLang")}</span>
      <LangChip name={look.wrongLang.currentName} onClick={onChangeLang} />
    </div>
  );
}
