import { FIXTURE_NOW, FIXTURES } from "@/features/voice/fixtures.js";
import { replyLook } from "@/features/voice/replyLook.js";
import { useLang } from "@/i18n/index.jsx";
import { ReplyBody } from "./replyParts.jsx";

// en-replies: the page, the four columns and the card of one state. The board's captions are the
// designer's notes and are not built; the fixture's name goes on the card as data-fixture.
const PAGE = {
  boxSizing: "border-box",
  padding: "48px",
  background: "var(--surface-page)",
  fontFamily: "var(--font-sans)",
  color: "var(--ink)",
  minHeight: "100dvh",
};
const GRID = {
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "20px",
  alignItems: "start",
};
const CARD = {
  background: "var(--surface)",
  border: "1px solid var(--line)",
  borderRadius: "16px",
  padding: "18px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  boxShadow: "var(--shadow-xs)",
};
const noop = () => {};

/**
 * DEV only, at /dev/replies: every fixture of the voice loop drawn as the phone's reply sheet body
 * (icon, tone, title, line, extra block, buttons) at the phone's own scale.
 */
export default function RepliesGallery() {
  const { lang } = useLang();
  return (
    <div style={PAGE}>
      <div style={GRID}>
        {Object.entries(FIXTURES).map(([name, item]) => {
          const look = replyLook({
            response: item.response,
            localError: item.localError,
            waitMinutes: item.waitMinutes,
            lang,
            team: item.team,
            platform: "phone",
            keptRecording: item.keptRecording,
            meName: item.meName,
            now: FIXTURE_NOW,
          });
          return (
            <div key={name} data-fixture={name} data-reply={look?.id ?? ""} style={CARD}>
              {look ? (
                <ReplyBody
                  look={look}
                  team={item.team}
                  speaking={false}
                  onStopSpeaking={noop}
                  onAction={noop}
                  onRow={noop}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
