// The R3 sign-up of both layouts: three steps (name + shop, role, phone + code) on /signup, /signup/team and
// /signup/otp, with a live preview of the job book. The steps hand their answers on in router state. The role is never
// sent: the server derives it (solo card = solo, manager card = team with no code, technician card = team + code).
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { api } from "@/api";
import { Avatar } from "@/components/ts/Avatar.jsx";
import { Icon } from "@/components/ts/Icon.jsx";
import { mobileDigits } from "@/components/ts/m/MField.jsx";
import { WBrandMark } from "@/components/ts/w/WBrand.jsx";
import { useT } from "@/i18n/index.jsx";
import { rememberMobile } from "@/lib/device.js";
import { groupMobile, phoneLabel } from "@/lib/format.js";
import { writeStored } from "@/lib/storage.js";
import { useSession } from "@/session/index.jsx";
import { landingFor } from "@/session/sections.js";
import BrowserNote from "./BrowserNote.jsx";
import LanguageChoice from "./LanguageChoice.jsx";
import { LoginStory } from "./LoginStory.tsx";
import { clock, errorWords, normaliseTeamCode, verifySignup } from "./logic.js";
import { OtpBoxes } from "./OtpBoxes.tsx";
import { ErrorLine, FIELD_INPUT, Field } from "./web/parts.jsx";

const CARDS = [
  { id: "solo", phone: "9000000001" },
  { id: "manager", phone: "9000000002" },
  { id: "technician", phone: "9000000003" },
];
const PATHS = ["/signup", "/signup/team", "/signup/otp"];
const RESEND_SECONDS = 30;

const PAGE = {
  minHeight: "100dvh",
  background: "var(--paper)",
  color: "var(--ink)",
  display: "flex",
  flexDirection: "column",
};
const PANEL = {
  background: "var(--paper-2)",
  display: "flex",
  flexDirection: "column",
};
const HEAD = {
  margin: "0",
  fontFamily: "var(--font-display)",
  fontWeight: "700",
  letterSpacing: "-0.02em",
  lineHeight: "1.05",
};
const Q = { ...HEAD, fontSize: "30px", lineHeight: "1.15" };
const BUTTON = {
  height: "52px",
  border: "0",
  borderRadius: "12px",
  background: "var(--neem)",
  color: "var(--neem-ink)",
  fontFamily: "inherit",
  fontSize: "16px",
  fontWeight: "600",
  cursor: "pointer",
  flex: "1",
};
const BACK = {
  width: "52px",
  height: "52px",
  flex: "none",
  display: "grid",
  placeItems: "center",
  borderRadius: "12px",
  border: "1px solid var(--line-strong)",
  color: "var(--ink)",
};
const LINK = { fontWeight: "600", color: "var(--neem-text)", fontSize: "14px" };
const MUTED = { margin: "0", fontSize: "14px", color: "var(--muted)" };

/** The live preview: the avatar fills with the initial as the name is typed, then shows the role's face. */
function Preview({ a, compact }) {
  const t = useT();
  const picked = CARDS.find((c) => c.id === a.card);
  const name = a.name.trim();
  const size = compact ? 44 : 72;
  const avatarStyle = {
    width: `${size}px`,
    height: `${size}px`,
    fontSize: compact ? "20px" : "34px",
    fontFamily: "var(--font-display)",
    fontWeight: "700",
    flex: "none",
    background: name || picked ? "var(--neem)" : "transparent",
    color: "var(--neem-ink)",
    border: name || picked ? "0" : "2px dashed var(--muted)",
  };
  const words = (
    <div style={{ minWidth: "0" }}>
      <b
        style={{
          display: "block",
          fontFamily: "var(--font-display)",
          fontSize: compact ? "18px" : "26px",
          lineHeight: "1.1",
          color: name ? "var(--ink)" : "var(--muted)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {name || t("r3.signup.pvName")}
      </b>
      <span style={{ ...MUTED, color: "var(--ink-2)", display: "block", marginTop: "4px" }}>
        {a.shop.trim() || t("r3.signup.pvShop")}
      </span>
    </div>
  );
  const tags = (
    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
      {picked ? <span style={TAG}>{t(`r3.signup.card.${picked.id}`)}</span> : null}
      <span style={{ ...TAG, background: "var(--paper-2)", color: "var(--ink-2)" }}>
        +91 {groupMobile(a.mobile)}
      </span>
    </div>
  );
  const avatar = <Avatar name={name} phone={picked?.phone} size={48} style={avatarStyle} />;
  const box = {
    background: "var(--card)",
    borderRadius: "var(--r-l)",
    boxShadow: "var(--sh-1)",
    boxSizing: "border-box",
  };
  if (compact)
    return (
      <div
        role="img"
        aria-label={t("r3.signup.preview")}
        style={{
          ...box,
          height: "72px",
          padding: "0 14px",
          display: "flex",
          alignItems: "center",
          gap: "12px",
        }}
      >
        {avatar}
        {words}
      </div>
    );
  return (
    <div
      role="img"
      aria-label={t("r3.signup.preview")}
      style={{
        ...box,
        width: "360px",
        height: "200px",
        padding: "18px 22px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{ ...MUTED, display: "flex", justifyContent: "space-between", fontWeight: "600" }}
      >
        <span>{t("r3.signup.pvTitle")}</span>
        <span>{t("r3.signup.pvEmpty")}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "16px", minWidth: "0" }}>
        {avatar}
        {words}
      </div>
      {tags}
    </div>
  );
}
const TAG = {
  fontSize: "12.5px",
  fontWeight: "600",
  padding: "3px 10px",
  borderRadius: "999px",
  background: "var(--neem-soft)",
  color: "var(--neem-text)",
};

/** SignupFlow({ step, variant }): `step` 1 name + shop, 2 role, 3 phone + code; `variant` "web" or "mobile". */
export default function SignupFlow({ step, variant }) {
  const t = useT();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { adopt } = useSession();
  const web = variant === "web";
  const [a, setA] = useState(() => ({
    name: state?.name ?? "",
    shop: state?.shop ?? "",
    card: state?.card ?? "",
    code: state?.code ?? "",
    mobile: state?.mobile ?? "",
  }));
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [given, setGiven] = useState(""); // the code the server's reply showed: only that earns the "filled" line
  const [bySms, setBySms] = useState(false); // the reply said the code went by SMS (it carries the wait before a resend)
  const [left, setLeft] = useState(0); // seconds until Resend opens; only when the code is hidden
  const [len, setLen] = useState(6);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  // The resend clock runs while a hidden code waits to be typed.
  useEffect(() => {
    if (left <= 0) return undefined;
    const id = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [left]);
  const set = (patch) => {
    setA((old) => ({ ...old, ...patch }));
    setError(null);
  };

  // A later step needs the answers of the step before, else the person starts again.
  if (step > 1 && !state?.name?.trim()) return <Navigate to="/signup" replace />;
  if (step > 2 && !state?.card) return <Navigate to="/signup/team" state={state} replace />;

  const technician = a.card === "technician";
  const teamCode = technician ? normaliseTeamCode(a.code) : "";
  const ready =
    step === 1
      ? a.name.trim() !== ""
      : step === 2
        ? a.card !== "" && (!technician || teamCode !== "")
        : sent
          ? otp.length === len
          : a.mobile.length === 10;
  const taken = error?.key === "start.taken";
  const expired = error?.key === "start.otpExpired";

  const sendCode = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setBusy(true);
    try {
      const reply = await api.signup({ mobile: a.mobile, name: a.name.trim() });
      const code = reply?.otp ? String(reply.otp) : "";
      setLen(code.length || 6);
      setOtp(code);
      setGiven(code);
      setBySms(!code && reply?.sent === true && reply.resend_after_s !== undefined);
      const wait = Number(reply?.resend_after_s);
      setLeft(code ? 0 : Number.isFinite(wait) && wait > 0 ? Math.ceil(wait) : RESEND_SECONDS);
      setSent(true);
    } catch (failure) {
      setError(errorWords(failure));
      const wait = Number(failure?.retryAfter);
      if (failure?.code === "slow_down" && wait > 0) setLeft(Math.min(Math.ceil(wait), 3600));
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const create = async (digits = otp) => {
    if (given && digits.length === len && digits !== given) {
      setOtp("");
      return setError({ key: "start.wrongOtp" });
    }
    if (digits.length !== len || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const shop = a.shop.trim();
    const result = await verifySignup(
      api,
      {
        mobile: a.mobile,
        otp: digits,
        kind: a.card === "solo" ? "solo" : "team",
        ...(technician ? { team_code: teamCode } : {}),
        // a blank shop name is a 400; a technician joins a shop that is already named
        ...(shop && !technician ? { shop_name: shop } : {}),
      },
      { shown: given !== "" },
    );
    inFlight.current = false;
    if (result.ok) {
      writeStored("kk.handsFree", null); // a new account starts with hands-free off
      const me = adopt(result.response);
      rememberMobile(a.mobile);
      navigate(landingFor(me), { replace: true });
    } else {
      setError(result.words);
      if (result.words?.key === "start.wrongOtp") setOtp("");
      setBusy(false);
    }
  };

  const submit = () => {
    if (!ready) return;
    if (step < 3) navigate(PATHS[step], { state: a });
    else if (sent) create();
    else sendCode();
  };

  const form = (
    <form
      noValidate
      aria-label={t("r3.signup.title")}
      className="rise"
      style={{ display: "flex", flexDirection: "column", gap: "16px" }}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div
        role="progressbar"
        aria-label={t("r3.signup.progress")}
        aria-valuemin={1}
        aria-valuemax={3}
        aria-valuenow={step}
        style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}
      >
        {[1, 2, 3].map((n) => (
          <i
            key={n}
            style={{
              height: "6px",
              borderRadius: "6px",
              background: n <= step ? "var(--neem)" : "var(--rule)",
            }}
          />
        ))}
      </div>
      <p style={MUTED}>{t("r3.signup.step", { n: step })}</p>
      <h2 style={Q}>{t(["r3.signup.nameQ", "r3.signup.roleQ", "r3.signup.verify"][step - 1])}</h2>

      {step === 1 ? (
        <>
          <Field label={t("w.start.name")}>
            <input
              type="text"
              autoComplete="name"
              maxLength={40}
              placeholder={t("w.start.namePlaceholder")}
              // biome-ignore lint/a11y/noAutofocus: the name is the first thing on the page
              autoFocus
              value={a.name}
              style={FIELD_INPUT}
              onChange={(event) => set({ name: event.target.value })}
            />
          </Field>
          <Field label={t("r3.signup.shop")}>
            <input
              type="text"
              autoComplete="organization"
              maxLength={60}
              value={a.shop}
              style={FIELD_INPUT}
              onChange={(event) => set({ shop: event.target.value })}
            />
          </Field>
          <LanguageChoice grid={!web} label={t("w.start.language")} />
        </>
      ) : null}

      {step === 2 ? (
        <>
          <div
            role="radiogroup"
            aria-label={t("r3.signup.roleLabel")}
            style={{
              display: "grid",
              gridTemplateColumns: web ? "repeat(3, 1fr)" : "1fr",
              gap: "12px",
            }}
          >
            {CARDS.map(({ id, phone }) => {
              const on = a.card === id;
              return (
                // biome-ignore lint/a11y/useSemanticElements: a card that reads as a radio
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className="kk-btn-reset"
                  onClick={() => set({ card: id })}
                  style={{
                    display: "flex",
                    flexDirection: web ? "column" : "row",
                    alignItems: web ? "flex-start" : "center",
                    gap: "12px",
                    textAlign: "left",
                    padding: "16px",
                    minHeight: web ? "132px" : "72px",
                    borderRadius: "var(--r-m)",
                    border: `1.5px solid ${on ? "var(--neem)" : "var(--rule)"}`,
                    background: on ? "var(--neem-soft)" : "var(--card)",
                    color: "var(--ink-2)",
                  }}
                >
                  <Avatar name="" phone={phone} size={40} />
                  <span>
                    <b style={{ display: "block", color: "var(--ink)", fontSize: "17px" }}>
                      {t(`r3.signup.card.${id}`)}
                    </b>
                    <span style={{ fontSize: "13.5px", color: "var(--muted)" }}>
                      {t(`r3.signup.role.${id}`)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {technician ? (
            <Field
              label={t("shell.teamCode")}
              help={t("w.start.teamHelp")}
              invalid={error?.key === "start.wrongTeamCode"}
            >
              <input
                type="text"
                maxLength={12}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                required
                placeholder={t("w.start.teamCodePlaceholder")}
                value={a.code}
                style={FIELD_INPUT}
                onChange={(event) => set({ code: event.target.value.toUpperCase() })}
              />
            </Field>
          ) : null}
        </>
      ) : null}

      {step === 3 ? (
        <>
          <Field label={t("w.start.mobile")} prefix="+91" invalid={taken}>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder={t("m.start.mobilePlaceholder")}
              // biome-ignore lint/a11y/noAutofocus: the number is the first thing on this step
              autoFocus
              value={groupMobile(a.mobile)}
              style={FIELD_INPUT}
              onChange={(event) => {
                set({ mobile: mobileDigits(event.target.value) });
                setSent(false);
                setOtp("");
                setLeft(0);
              }}
            />
          </Field>
          {sent ? (
            <>
              <OtpBoxes
                autoFocus
                length={len}
                value={otp}
                disabled={busy}
                invalid={error?.key === "start.wrongOtp"}
                label={(n) => t("r3.login.digit", { n })}
                onChange={(next) => {
                  setOtp(next);
                  setError(null);
                }}
                onComplete={create}
              />
              {bySms ? (
                <div role="status" style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  <p style={MUTED}>{t("r3.login.sentSms", { phone: phoneLabel(a.mobile) })}</p>
                  <p style={MUTED}>{t("start.smsProvider")}</p>
                </div>
              ) : (
                <p role="status" style={MUTED}>
                  {t(given && otp === given ? "r3.signup.filled" : "r3.login.typeIt")}
                </p>
              )}
            </>
          ) : null}
        </>
      ) : null}

      <ErrorLine>{error ? t(error.key, error.vars) : null}</ErrorLine>
      {taken ? (
        <Link to="/login" state={{ mobile: a.mobile }} style={LINK}>
          {t("start.login")}
        </Link>
      ) : null}
      {expired ? (
        <Link to="/signup" state={a} style={LINK}>
          {t("start.startAgain")}
        </Link>
      ) : null}

      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        {step > 1 ? (
          <Link to={PATHS[step - 2]} state={a} aria-label={t("action.back")} style={BACK}>
            <Icon name="chevron-left" size={20} stroke="currentColor" strokeWidth={1.8} />
          </Link>
        ) : null}
        <button
          type="submit"
          style={{ ...BUTTON, opacity: ready && !busy ? 1 : 0.5 }}
          disabled={!ready || busy}
          aria-busy={busy ? "true" : undefined}
        >
          {t(step < 3 ? "r3.signup.continue" : sent ? "r3.signup.create" : "r3.signup.sendCode")}
        </button>
      </div>
      {sent ? (
        <button
          type="button"
          className="kk-btn-reset"
          style={{ ...LINK, alignSelf: "center", minHeight: "44px", opacity: left > 0 ? 0.6 : 1 }}
          disabled={left > 0}
          onClick={sendCode}
        >
          {left > 0 ? t("r3.login.resendIn", { time: clock(left) }) : t("r3.login.resend")}
        </button>
      ) : null}
      <p style={MUTED}>
        {t("r3.signup.have")}{" "}
        <Link to="/login" state={{ mobile: a.mobile }} style={LINK}>
          {t("r3.login.title")}
        </Link>
      </p>
    </form>
  );

  const brand = <WBrandMark size={36} label={t("brand.name")} />;
  if (!web)
    return (
      <div style={PAGE}>
        <header
          style={{ padding: "6px 20px", height: "52px", display: "flex", alignItems: "center" }}
        >
          {brand}
        </header>
        <section style={{ ...PANEL, padding: "16px 16px 12px", gap: "10px" }}>
          <h1 style={{ ...HEAD, fontSize: "28px" }}>{t("r3.signup.title")}</h1>
          <Preview a={a} compact />
        </section>
        <main style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px" }}>
          {form}
          <BrowserNote />
        </main>
      </div>
    );
  return (
    <div style={PAGE}>
      <header style={{ height: "64px", padding: "0 32px", display: "flex", alignItems: "center" }}>
        {brand}
      </header>
      <div style={{ flex: "1", display: "grid", gridTemplateColumns: "420px 1fr", minHeight: "0" }}>
        <section style={{ ...PANEL, padding: "36px 44px 28px", gap: "20px" }}>
          <div>
            <h1 style={{ ...HEAD, fontSize: "46px" }}>{t("r3.signup.title")}</h1>
          </div>
          <Preview a={a} compact={false} />
          <LoginStory variant="mobile" />
          <div style={{ marginTop: "auto", maxWidth: "340px" }}>
            <BrowserNote variant="web" />
          </div>
        </section>
        <main
          style={{
            padding: "36px 40px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ width: "480px" }}>{form}</div>
        </main>
      </div>
    </div>
  );
}
