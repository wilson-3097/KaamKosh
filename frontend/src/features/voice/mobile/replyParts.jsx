import { useContext } from "react";
import { CountdownRing } from "@/components/ts/CountdownRing.jsx";
import { HeardText, SPAN_COLOR } from "@/components/ts/HeardText.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { MBadge } from "@/components/ts/m/MBadge.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MNote } from "@/components/ts/m/MNote.jsx";
import {
  HeardLine,
  PickList,
  PickRow,
  ReplyHead56,
  ReplyLine,
  SpeakingRow,
} from "@/components/ts/m/MReply.jsx";
import { MFieldRow, MRowList, MVisitRow } from "@/components/ts/m/MRowList.jsx";
import { TONE } from "@/components/ts/tokens.js";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";
import { LangChip } from "./LangPicker.jsx";

const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px" };
const SUFFIX = { fontWeight: "400", color: "var(--ink-muted)" };
const SECTION = { fontSize: "16px", fontWeight: "600", color: "var(--ink-muted)" };
const ACTIONS = { display: "flex", gap: "12px" };

const HEARD_BLOCK = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "10px 12px",
  borderRadius: "12px",
  background: "var(--surface-subtle)",
};
const HEARD_LABEL = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "15px",
  color: "var(--ink-muted)",
};
const HEARD_TEXT = { fontSize: "16px", lineHeight: "1.55" };
const LEGEND = { display: "flex", flexWrap: "wrap", gap: "14px" };
const LEGEND_ITEM = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  fontSize: "14px",
  color: "var(--ink-muted)",
};
const legendBar = (color) => ({
  width: "16px",
  height: "3px",
  borderRadius: "2px",
  background: color,
});
const HEARD_PLAIN = { display: "flex", gap: "8px", fontSize: "15px", color: "var(--ink-muted)" };
const HEAD = { display: "flex", alignItems: "center", gap: "10px" };
const HEAD_TITLE = { fontSize: "18px", fontWeight: "600" };
const REPLY_NOTE = {
  display: "inline-flex",
  alignItems: "flex-start",
  gap: "6px",
  fontSize: "15px",
  lineHeight: "1.4",
  color: "var(--ink-muted)",
};
const CHANGES_TITLE = { fontSize: "15px", fontWeight: "600", color: "var(--ink-muted)" };
const CHANGE_ROW = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 0",
  fontSize: "16px",
};
const CHANGE_ROW_NEXT = { ...CHANGE_ROW, borderTop: "1px solid var(--line)" };
const CHANGE_LABEL = { flex: "none", width: "96px", color: "var(--ink-muted)" };
const CHANGE_BEFORE = { textDecoration: "line-through", color: "var(--ink-subtle)" };
const CHANGE_AFTER = { fontWeight: "600" };
const NEXT_CHIP = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "40px",
  padding: "0 14px",
  borderRadius: "999px",
  border: "1px solid var(--primary-line)",
  background: "var(--primary-soft)",
  color: "var(--primary-text)",
  fontFamily: "inherit",
  fontSize: "15px",
  fontWeight: "500",
  cursor: "pointer",
};
const UNDO_ROW = { display: "flex", alignItems: "center", gap: "12px" };
const QUIET = {
  display: "inline-flex",
  alignItems: "flex-start",
  gap: "6px",
  fontSize: "15px",
  lineHeight: "1.4",
  color: "var(--warning-text)",
};
const WRONG = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  flexWrap: "wrap",
  padding: "12px 14px",
  borderRadius: "12px",
  background: "var(--primary-soft)",
  border: "1px solid var(--primary-line)",
};
const WRONG_TEXT = { flex: "1", fontSize: "16px", fontWeight: "500" };
const RING_BOX = {
  position: "relative",
  display: "inline-flex",
  width: "44px",
  height: "44px",
  flex: "none",
};
const RING_NUMBER = {
  position: "absolute",
  inset: "0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "17px",
  fontWeight: "600",
};
const HELD_TEXT = { display: "flex", flexDirection: "column", gap: "2px" };
const HELD_HINT = { fontSize: "15px", color: "var(--ink-muted)" };
const NEXT_ROW = { display: "flex", flexWrap: "wrap", gap: "8px" };
const DUE = { color: "#b45309" };
const NEXT_ICONS = {
  say: "send",
  choose: "check",
  open_job: "chevron-right",
  open_chat: "message-circle",
  ask_manager: "user",
};

/** "“sentence”" back to the bare sentence: HeardLine adds the curly quotes itself. */
const bare = (heard) => heard.replace(/^“/, "").replace(/”$/, "");

/**
 * Team and the look of a history answer decide the sheet's gap (en-salim-history draws 14px); the
 * gap boards (receipt, heard text, wrong language) draw 14px for every card.
 */
export const sheetGap = (look, team) => {
  if (look?.id === "history" && team) return "14px";
  const gapCard =
    look &&
    (look.heardSpans?.spans.length > 0 ||
      look.changes.length > 0 ||
      look.itemRows.length > 0 ||
      look.replyNote ||
      look.quietNote ||
      look.wrongLang);
  return gapCard ? "14px" : "16px";
};

/**
 * What the server understood, as the Heard block: the sentence in the script it was said in with
 * its spans underlined (a name in blue, money in amber) and, under it, what each colour means for
 * the kinds that are there. `heard`: { text, spans }. `muted`: the words of the wrong language.
 */
export function HeardBlock({ heard, label, legend = false, muted = false }) {
  const t = useT();
  const kinds = new Set(heard.spans.map((span) => span.kind));
  const entries = [
    ["name", t("gap.legend.customer"), SPAN_COLOR.light.name],
    ["money", t("gap.legend.money"), SPAN_COLOR.light.money],
  ].filter(([kind]) => kinds.has(kind));
  return (
    <div data-part="heard-block" style={HEARD_BLOCK}>
      <span style={HEARD_LABEL}>
        <Icon name="mic" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
        {label}
      </span>
      <HeardText
        heard={heard}
        style={muted ? { ...HEARD_TEXT, color: "var(--ink-muted)" } : HEARD_TEXT}
      />
      {legend && entries.length > 0 ? (
        <div style={LEGEND}>
          {entries.map(([kind, name, color]) => (
            <span key={kind} style={LEGEND_ITEM}>
              <span style={legendBar(color)} />
              {name}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** True while hands-free is on: the phone then shows no Heard block, the reply is spoken (owner's call, 30 Nov). */
function useHandsOn() {
  return Boolean(useContext(VoiceContext)?.handsFree?.on);
}

/** The sentence that was said, drawn as the Heard block when it has spans or another script. */
function HeardPart({ look }) {
  const t = useT();
  const handsOn = useHandsOn();
  if (handsOn) return null;
  const heard = look.heardSpans;
  const special = look.wrongLang || look.heardLabel !== t("gap.heard");
  if (heard && (heard.spans.length > 0 || special)) {
    return (
      <HeardBlock
        heard={heard}
        label={look.heardLabel}
        legend
        muted={look.wrongLang !== null && heard.spans.length === 0}
      />
    );
  }
  if (look.heard) return <HeardLine>{bare(look.heard)}</HeardLine>;
  if (heard) {
    return (
      <div data-part="heard" style={HEARD_PLAIN}>
        <Icon name="mic" size={16} stroke="var(--ink-muted)" strokeWidth={1.75} />
        <span>{`“${heard.text}”`}</span>
      </div>
    );
  }
  return null;
}

/** The head of a reply that has a badge beside its title ("Part paid"). */
function BadgeHead({ look, titleId }) {
  const tone = TONE[look.tone] ? look.tone : "info";
  const c = TONE[tone];
  return (
    <div data-tone={tone} style={HEAD}>
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: "36px",
          height: "36px",
          flex: "none",
          borderRadius: "999px",
          background: c.soft,
          border: `1px solid ${c.line}`,
        }}
      >
        <Icon name={look.icon} size={18} stroke={c.text} strokeWidth={2} />
      </span>
      <span id={titleId} style={HEAD_TITLE}>
        {look.title}
      </span>
      <span style={{ flex: "1" }} />
      <MBadge tone={look.payBadge.tone} icon={look.payBadge.icon}>
        {look.payBadge.label}
      </MBadge>
    </div>
  );
}

/** The buttons of a reply; with a quiet note the Undo button sits beside it. */
function Buttons({ look, onAction }) {
  const undo = look.quietNote ? look.actions.find((action) => action.id === "undo") : null;
  const rest = undo ? look.actions.filter((action) => action !== undo) : look.actions;
  const button = (action, flex) => (
    <MButton
      key={action.id}
      variant={action.primary ? "primary" : "secondary"}
      size="48"
      flex={flex}
      icon={action.icon}
      onClick={() => onAction(action.id)}
    >
      {action.label}
    </MButton>
  );
  return (
    <>
      {undo ? (
        <div style={UNDO_ROW}>
          {button(undo, false)}
          <span style={QUIET}>
            <Icon name="triangle-alert" size={16} stroke="var(--warning-text)" strokeWidth={2} />
            <span>{look.quietNote}</span>
          </span>
        </div>
      ) : null}
      {rest.length > 0 ? (
        <div style={ACTIONS}>{rest.map((action) => button(action, true))}</div>
      ) : null}
    </>
  );
}

/**
 * The read-back card ("Saving in 4 s"): the ring, what was heard, the server's line, the two
 * buttons. `held`: heldLook(). Props: held, speaking, onStopSpeaking(), onAction(id), titleId.
 */
export function HeldBody({ held, speaking, onStopSpeaking, onAction, titleId }) {
  const t = useT();
  const handsOn = useHandsOn();
  return (
    <>
      <div style={HEAD}>
        <span style={RING_BOX}>
          <CountdownRing size={44} stroke={5} fraction={held.fraction} label={held.ringLabel} />
          <span style={RING_NUMBER}>{held.secondsLeft}</span>
        </span>
        <div style={HELD_TEXT}>
          <span id={titleId} style={HEAD_TITLE}>
            {held.title}
          </span>
          <span style={HELD_HINT}>{held.hint}</span>
        </div>
      </div>
      {held.heardSpans && !handsOn ? (
        <HeardBlock heard={held.heardSpans} label={held.heardLabel} />
      ) : null}
      <ReplyLine>{held.line}</ReplyLine>
      {speaking ? <SpeakingRow onStop={onStopSpeaking}>{t("m.voice.speaking")}</SpeakingRow> : null}
      <div style={ACTIONS}>
        {held.actions.map((action) => (
          <MButton
            key={action.id}
            variant={action.primary ? "primary" : "secondary"}
            size="48"
            flex
            icon={action.icon}
            disabled={held.busy}
            onClick={() => onAction(action.id)}
          >
            {action.label}
          </MButton>
        ))}
      </div>
    </>
  );
}

/** The value of one fact row: text, the muted suffix of an estimate, or a badge. */
function FactValue({ fact }) {
  if (fact.badge) {
    return (
      <MBadge tone={fact.badge.tone} icon={fact.badge.icon}>
        {fact.badge.label}
      </MBadge>
    );
  }
  if (fact.suffix) {
    return (
      <>
        {`${fact.value} `}
        <span style={SUFFIX}>{fact.suffix}</span>
      </>
    );
  }
  return fact.value;
}

/**
 * Everything a reply draws under the grabber, from one replyLook({ platform: "phone" }):
 * heard block or line, head, sentence, English-reply note, Speaking row, chips, fact rows or the
 * bill's lines, latest-update note, earlier visits, rows to tap, "What changed", next chips, the
 * wrong-language link, buttons. Props: look, team, speaking, onStopSpeaking(), onAction(id),
 * onRow(row), onChip(chip), onPickLang() (opens the language picker), titleId (the id the sheet
 * is named by; none in the gallery).
 */
export function ReplyBody({
  look,
  team,
  speaking,
  onStopSpeaking,
  onAction,
  onRow,
  onChip,
  onPickLang,
  titleId,
}) {
  const t = useT();
  const billRows = look.itemRows.length > 0;
  // A chip that only repeats a button of the card is not drawn twice.
  const nextChips = look.nextChips.filter(
    (chip) => !look.actions.some((action) => action.label === chip.label),
  );
  return (
    <>
      <HeardPart look={look} />
      {look.payBadge && billRows ? (
        <BadgeHead look={look} titleId={titleId} />
      ) : (
        <ReplyHead56
          tone={look.tone}
          icon={look.icon}
          title={look.title}
          subtitle={look.subtitle ?? look.insight?.range ?? null}
          id={titleId}
        />
      )}
      {look.line ? <ReplyLine size={look.lineSize}>{look.line}</ReplyLine> : null}
      {look.replyNote ? (
        <span style={REPLY_NOTE}>
          <Icon name="languages" size={16} stroke="var(--ink-muted)" strokeWidth={2} />
          <span>{look.replyNote}</span>
        </span>
      ) : null}
      {speaking ? <SpeakingRow onStop={onStopSpeaking}>{t("m.voice.speaking")}</SpeakingRow> : null}
      {look.chips.length > 0 ? (
        <div style={CHIPS}>
          {look.chips.map((chip) => (
            <MBadge key={chip.key} tone={chip.tone} icon={chip.icon}>
              {chip.label}
            </MBadge>
          ))}
        </div>
      ) : null}
      {billRows ? (
        <MRowList pad="4">
          {look.itemRows.map((row, index) => (
            <MFieldRow key={`item-${row.key}`} label={row.label} first={index === 0}>
              {row.value}
            </MFieldRow>
          ))}
          {look.moneyRows.map((row) => (
            <MFieldRow key={row.key} label={row.label}>
              {row.key === "due" ? <span style={DUE}>{row.value}</span> : row.value}
            </MFieldRow>
          ))}
        </MRowList>
      ) : look.facts.length > 0 ? (
        <MRowList pad="4">
          {look.facts.map((fact, index) => (
            <MFieldRow key={fact.key} label={fact.label} first={index === 0}>
              <FactValue fact={fact} />
            </MFieldRow>
          ))}
        </MRowList>
      ) : null}
      {look.note ? (
        <MNote tone="primary" icon={look.note.icon}>
          {look.note.text}
        </MNote>
      ) : null}
      {look.visits.length > 0 ? (
        <>
          {team ? (
            <div style={SECTION}>{t("m.voice.earlier", { n: look.visits.length })}</div>
          ) : null}
          <MRowList pad="2">
            {look.visits.map((visit, index) => (
              <MVisitRow
                key={visit.key}
                date={visit.date}
                work={visit.work}
                amount={visit.amount}
                first={index === 0}
              />
            ))}
          </MRowList>
        </>
      ) : null}
      {look.rows.length > 0 ? (
        <PickList>
          {look.rows.map((row) => (
            <PickRow
              key={row.key}
              title={row.title}
              subtitle={row.subtitle}
              onClick={() => onRow(row)}
            />
          ))}
        </PickList>
      ) : null}
      {look.changes.length > 0 ? (
        <>
          <span style={CHANGES_TITLE}>{look.changesTitle}</span>
          <MRowList pad="2">
            {look.changes.map((row, index) => (
              <div key={row.key} style={index === 0 ? CHANGE_ROW : CHANGE_ROW_NEXT}>
                <span style={CHANGE_LABEL}>{row.label}</span>
                {row.before !== "" ? (
                  <>
                    <span style={CHANGE_BEFORE}>{row.before}</span>
                    <Icon
                      name="chevron-right"
                      size={16}
                      stroke="var(--ink-muted)"
                      strokeWidth={1.75}
                    />
                  </>
                ) : null}
                <span style={CHANGE_AFTER}>{row.after}</span>
              </div>
            ))}
          </MRowList>
        </>
      ) : null}
      {nextChips.length > 0 ? (
        <div style={NEXT_ROW}>
          {nextChips.map((chip) => (
            <button key={chip.key} type="button" style={NEXT_CHIP} onClick={() => onChip?.(chip)}>
              <Icon
                name={NEXT_ICONS[chip.action] ?? "check"}
                size={16}
                stroke="var(--primary-text)"
                strokeWidth={2}
              />
              {chip.label}
            </button>
          ))}
        </div>
      ) : null}
      {look.wrongLang ? (
        <div data-part="wrong-lang" style={WRONG}>
          <span style={WRONG_TEXT}>{t("gap.wrongLang")}</span>
          <LangChip
            name={look.wrongLang.currentName}
            label={t("gap.vm.langAria", { name: look.wrongLang.currentName })}
            onClick={onPickLang}
          />
        </div>
      ) : null}
      {look.actions.length > 0 ? <Buttons look={look} onAction={onAction} /> : null}
    </>
  );
}
