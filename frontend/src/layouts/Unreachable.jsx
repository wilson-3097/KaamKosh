import { Icon } from "@/components/ts/Icon.jsx";
import { MButton } from "@/components/ts/m/MButton.jsx";
import { MErrorLine } from "@/components/ts/m/MField.jsx";
import { FONT } from "@/components/ts/tokens.js";
import { WButton } from "@/components/ts/w/WButton.jsx";
import { useT } from "@/i18n/index.jsx";
import { useSession } from "@/session/index.jsx";
import MobileShell from "./MobileShell.jsx";
import { useLayoutMode } from "./useLayoutMode.js";

// Not drawn (ARCHITECTURE 4.1, 10.18): the start pages' body on the phone; a small white card on the web.
const BODY = { padding: "28px 24px", gap: "20px" };
const WEB_ROOT = {
  minHeight: "100dvh",
  boxSizing: "border-box",
  background: "var(--shell)",
  fontFamily: FONT,
  color: "var(--ink)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
};
const WEB_CARD = {
  width: "min(480px, 100%)",
  boxSizing: "border-box",
  background: "var(--surface)",
  borderRadius: "16px",
  padding: "24px",
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "16px",
};
const WEB_LINE = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  color: "var(--danger-text)",
  fontSize: "14px",
  fontWeight: "500",
};

/**
 * The kept session could not be checked (no network, the server restarting). The person is still
 * signed in, so this is not the login: one line and Retry. The session also retries by itself.
 */
export default function Unreachable() {
  const { retry, checking } = useSession();
  const t = useT();
  const web = useLayoutMode() === "web";
  const busy = checking ? true : undefined;

  if (web) {
    return (
      <div style={WEB_ROOT}>
        <div style={WEB_CARD}>
          <div role="alert" style={WEB_LINE}>
            <Icon name="wifi-off" size={16} stroke="var(--danger-text)" strokeWidth={1.75} />
            {t("shell.unreachable")}
          </div>
          <WButton
            variant="secondary"
            icon="rotate-ccw"
            onClick={retry}
            disabled={checking}
            aria-busy={busy}
          >
            {t("action.retry")}
          </WButton>
        </div>
      </div>
    );
  }
  return (
    <MobileShell header="brand" body={BODY}>
      <MErrorLine icon="wifi-off">{t("shell.unreachable")}</MErrorLine>
      <MButton
        variant="secondary"
        icon="rotate-ccw"
        onClick={retry}
        disabled={checking}
        aria-busy={busy}
      >
        {t("action.retry")}
      </MButton>
    </MobileShell>
  );
}
