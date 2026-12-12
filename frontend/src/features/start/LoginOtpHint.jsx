// The status line under the code boxes. It only draws: LoginCard asks the server for a code, on the tap of Get code
// and of Resend, never from here (a mount that asked would send an SMS for every render, twice in development).
// `status`: "idle" nothing asked on this screen, "loading", "filled" (the server showed the code: demo), "sent" (the
// code went by SMS), "hidden" (the server keeps the code hidden), "failed" (could not ask: Retry asks again),
// "refused" (the send was refused: the error words say it, so nothing is drawn here).
import { useT } from "@/i18n/index.jsx";
import { phoneLabel } from "@/lib/format.js";

const LINE = { margin: "0", fontSize: "14px", lineHeight: "1.4", color: "var(--muted)" };
const RETRY = {
  alignSelf: "flex-start",
  minHeight: "44px",
  fontWeight: "600",
  color: "var(--neem-text)",
};

/** LoginOtpHint({ status, mobile, onRetry }) */
export default function LoginOtpHint({ status = "idle", mobile = "", onRetry }) {
  const t = useT();
  if (status === "refused") return null;
  if (status === "failed")
    return (
      <div role="status" style={{ display: "flex", flexDirection: "column" }}>
        <p style={{ ...LINE, color: "var(--ink)" }}>{t("err.notLoaded")}</p>
        <button type="button" className="kk-btn-reset" style={RETRY} onClick={onRetry}>
          {t("action.retry")}
        </button>
      </div>
    );
  if (status === "sent")
    return (
      <div role="status" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <p style={LINE}>{t("r3.login.sentSms", { phone: phoneLabel(mobile) })}</p>
        <p style={LINE}>{t("start.smsProvider")}</p>
      </div>
    );
  return (
    <p role="status" aria-busy={status === "loading" ? "true" : undefined} style={LINE}>
      {t(
        status === "loading"
          ? "r3.login.getting"
          : status === "filled"
            ? "r3.login.filled"
            : "r3.login.typeIt",
      )}
    </p>
  );
}
