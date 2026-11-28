import { FIXTURE_NOW, FIXTURES } from "@/features/voice/fixtures.js";
import { replyLook } from "@/features/voice/replyLook.js";
import { useLang } from "@/i18n/index.jsx";

/**
 * PLACEHOLDER (step F4; unit U2 owns this file afterwards and draws the phone-scale reply sheets).
 * DEV only, at /dev/replies: every fixture's look as plain text.
 */
export default function RepliesGallery() {
  const { lang } = useLang();
  return (
    <div
      style={{
        padding: "24px",
        fontFamily: "var(--font-sans)",
        fontSize: "16px",
        color: "var(--ink)",
      }}
    >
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
          <pre
            key={name}
            data-reply={look?.id ?? ""}
            style={{ whiteSpace: "pre-wrap", margin: "0 0 16px" }}
          >
            {`${name}\n${JSON.stringify(look, null, 2)}`}
          </pre>
        );
      })}
    </div>
  );
}
