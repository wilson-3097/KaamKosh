import { QueryClientContext } from "@tanstack/react-query";
import { useContext, useSyncExternalStore } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { KEYS } from "@/data/keys.js";
import { useVoiceHints } from "@/features/voice/shared.js";
import { useVoice } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

// en-gap-web-hints: the server's example sentences in the empty panel.
const BOX = {
  display: "flex",
  flexDirection: "column",
  gap: "10px",
  padding: "14px",
  borderRadius: "12px",
  background: "var(--shell)",
  border: "1px solid var(--shell-line)",
};
const TITLE = { fontSize: "13px", fontWeight: "600", color: "var(--on-shell-muted)" };
const LIST = {
  margin: "0",
  padding: "0",
  listStyle: "none",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};
// The line is a button (a tap says it), drawn as the plain line of the artboard.
const ITEM = {
  display: "flex",
  gap: "8px",
  width: "100%",
  padding: "0",
  border: "0",
  background: "none",
  color: "inherit",
  fontFamily: "inherit",
  fontSize: "14px",
  lineHeight: "1.45",
  textAlign: "left",
  cursor: "pointer",
};

const never = () => () => {};
/** True while the jobs list the page loaded is empty: the shop's first run. */
function useJobsEmpty(client) {
  const read = () => {
    const list = client?.getQueryData(KEYS.jobs)?.jobs;
    return Array.isArray(list) && list.length === 0;
  };
  return useSyncExternalStore(
    (listener) => (client ? client.getQueryCache().subscribe(listener) : never()),
    read,
    () => false,
  );
}

function Hints({ screen, firstRun }) {
  const t = useT();
  const voice = useVoice();
  const client = useContext(QueryClientContext);
  const empty = useJobsEmpty(client);
  const jobsScreen = screen === "jobs" || screen === "home";
  const { hints } = useVoiceHints(firstRun || (jobsScreen && empty) ? "first_run" : screen);
  if (hints.length === 0) return null;
  return (
    <div style={BOX} data-part="hints">
      <span style={TITLE}>{t("gap.hints.try")}</span>
      <ul style={LIST}>
        {hints.map((hint) => (
          <li key={hint.key} style={{ display: "flex" }}>
            <button type="button" style={ITEM} onClick={() => voice.submitText(hint.send)}>
              <Icon name="mic" size={14} stroke="var(--primary-dark-text)" strokeWidth={1.75} />
              <span>{`“${hint.say}”`}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * HintsBox({ screen, firstRun })
 * "Try saying" and the examples the server has for this screen (the first-run ones when the jobs
 * list is empty, or `firstRun`). Nothing when there is no query client to read them with.
 */
export default function HintsBox({ screen = "jobs", firstRun = false }) {
  const client = useContext(QueryClientContext);
  if (!client) return null;
  return <Hints screen={screen} firstRun={firstRun} />;
}
