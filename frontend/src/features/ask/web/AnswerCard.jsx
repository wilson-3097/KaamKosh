// The thread of the web Ask page (en-web-imran-ask): the question bubble, the answer as a small report
// (report/AskReport.tsx) and the not-available card of a line-only answer.
import { Icon } from "@/components/ts/Icon.jsx";
import { WCard } from "@/components/ts/w/WCard.jsx";
import { pickLine, useLang, useT } from "@/i18n/index.jsx";
import { CommunityCard } from "../CommunityCard.tsx";
import { AskReport } from "../report/AskReport.tsx";

const BUBBLE = {
  alignSelf: "flex-end",
  maxWidth: "70%",
  padding: "10px 14px",
  borderRadius: "12px 12px 4px 12px",
  background: "var(--primary-soft)",
  fontSize: "15px",
  lineHeight: "1.5",
};
const UNAVAILABLE_ROW = { display: "flex", gap: "10px", alignItems: "flex-start" };
const UNAVAILABLE_TEXT = { fontSize: "15px", lineHeight: "1.5" };

/** What the person asked, on the right. */
export function UserBubble({ children }) {
  return (
    <div data-part="question" style={BUBBLE}>
      {children}
    </div>
  );
}

/**
 * One answer of the assistant. A figures, table, series or comparison answer is the sentence and
 * its visual and its period; a line only (no result, or a table with no rows) is the
 * not-available card.
 */
export function AnswerCard({ message, onAsk = null, busy = false }) {
  const { lang } = useLang();
  const t = useT();
  const result = message.result;
  const line = pickLine(lang, message.reply) || message.text;
  if (message.community)
    return <CommunityCard community={message.community} line={message.reply} />;
  const drawn =
    result &&
    (result.kind === "figures" ||
      result.kind === "compare" ||
      (result.kind === "table" && result.rows.length > 0) ||
      (result.kind === "series" && result.rows.length > 0));
  if (!drawn) {
    // no result at all, or one with no rows: the question was not understood or has no data yet
    return (
      <WCard
        narrow
        pad="16px"
        gap="6px"
        data-part="answer"
        data-result="line"
        style={{ borderLeft: "4px solid var(--verm)" }}
      >
        <div style={UNAVAILABLE_ROW}>
          <Icon name="circle-help" size={18} stroke="var(--verm)" strokeWidth={1.75} />
          <span style={{ ...UNAVAILABLE_TEXT, fontWeight: "600", color: "var(--verm)" }}>
            {t("r3.ask.notCaught")}
          </span>
        </div>
        {line ? <span style={{ ...UNAVAILABLE_TEXT, color: "var(--muted)" }}>{line}</span> : null}
      </WCard>
    );
  }
  return <AskReport message={message} onAsk={onAsk} busy={busy} />;
}
