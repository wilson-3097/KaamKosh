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
import { useT } from "@/i18n/index.jsx";

const CHIPS = { display: "flex", flexWrap: "wrap", gap: "6px" };
const SUFFIX = { fontWeight: "400", color: "var(--ink-muted)" };
const SECTION = { fontSize: "16px", fontWeight: "600", color: "var(--ink-muted)" };
const ACTIONS = { display: "flex", gap: "12px" };

/** "“sentence”" back to the bare sentence: HeardLine adds the curly quotes itself. */
const bare = (heard) => heard.replace(/^“/, "").replace(/”$/, "");

/** Team and the look of a history answer decide the sheet's gap (en-salim-history draws 14px). */
export const sheetGap = (look, team) => (look?.id === "history" && team ? "14px" : "16px");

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
 * heard line, head, sentence, Speaking row, chips, fact rows, latest-update note, earlier visits,
 * rows to tap, buttons. Props: look, team, speaking, onStopSpeaking(), onAction(id), onRow(row),
 * titleId (the id the sheet is named by; none in the gallery).
 */
export function ReplyBody({ look, team, speaking, onStopSpeaking, onAction, onRow, titleId }) {
  const t = useT();
  return (
    <>
      {look.heard ? <HeardLine>{bare(look.heard)}</HeardLine> : null}
      <ReplyHead56
        tone={look.tone}
        icon={look.icon}
        title={look.title}
        subtitle={look.subtitle}
        id={titleId}
      />
      {look.line ? <ReplyLine size={look.lineSize}>{look.line}</ReplyLine> : null}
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
      {look.facts.length > 0 ? (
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
      {look.actions.length > 0 ? (
        <div style={ACTIONS}>
          {look.actions.map((action) => (
            <MButton
              key={action.id}
              variant={action.primary ? "primary" : "secondary"}
              size="56"
              flex
              icon={action.icon}
              onClick={() => onAction(action.id)}
            >
              {action.label}
            </MButton>
          ))}
        </div>
      ) : null}
    </>
  );
}
