import { TriangleAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { BackButton, OtpBoxes } from "@/components/kk";
import { useT } from "@/i18n/index.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import { cn } from "@/lib/utils.js";

/** "9000000001" is written "+91 90000 00001". */
export function fullNumber(mobile) {
  return `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`;
}

/** The signed-in address a login was asked from (router state `from`), or the Jobs list. */
export function afterLogin(state) {
  const from = state?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
    ? from
    : "/jobs";
}

/** The words for a failed call on a start screen: a string key. */
export function errorKey(error) {
  if (error?.code === "bad_login") return "start.wrongOtp";
  if (error?.code === "slow_down") return "start.slowDown";
  if (error?.code === "mobile_taken") return "start.taken";
  if (error?.code === "bad_team_code") return "start.wrongTeamCode";
  // The start screens send a number, an OTP and a name: of those only the number can be malformed.
  if (error?.code === "bad_request") return "start.badNumber";
  if (error?.code === "network") return "reply.network";
  return "start.tryAgain";
}

/**
 * The same, as `{ key, vars }` for `t(key, vars)`. A 429 that says how long to wait (the server
 * sends up to an hour) names the minutes; without that, or under a minute, it is "a minute".
 */
export function errorWords(error) {
  const key = errorKey(error);
  const seconds = Number(error?.retryAfter);
  if (key === "start.slowDown" && seconds > 60) {
    return { key: "start.slowDownMinutes", vars: { n: Math.ceil(seconds / 60) } };
  }
  return { key };
}

/**
 * The frame of a start screen, as a form (Enter and the main button both submit).
 * Phone: the back button row, the content (it scrolls), and `footer` pinned to the bottom.
 * Web: one centred column `width` wide, no back button, `footer` after a `gap` px space.
 * `back` is the back button's path, `backState` its router state. `below` goes under the footer's
 * main button (the "New account" link).
 */
export function StartFrame({
  back,
  backState,
  width = 400,
  gap = 24,
  footer,
  below,
  onSubmit,
  className,
  children,
}) {
  const wide = useIsWide();
  const submit = (event) => {
    event.preventDefault();
    onSubmit?.();
  };

  if (wide) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-paper p-[32px] text-body text-ink">
        <form
          noValidate
          onSubmit={submit}
          className="flex w-full flex-col"
          style={{ maxWidth: width }}
        >
          <div className={cn("flex flex-col", className)}>{children}</div>
          {footer ? <div aria-hidden="true" style={{ height: gap }} /> : null}
          {footer}
          {below}
        </form>
      </div>
    );
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex h-dvh flex-col bg-paper pt-safe text-body text-ink"
    >
      {back ? (
        <div className="flex flex-none items-center px-[20px] pt-[16px]">
          <BackButton to={back} state={backState} />
        </div>
      ) : null}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col overflow-y-auto px-[20px] pt-[24px] pb-[16px]",
          className,
        )}
      >
        {children}
      </div>
      {footer || below ? (
        <div
          className={cn(
            "flex-none px-[20px]",
            below
              ? "pb-[max(12px,env(safe-area-inset-bottom))]"
              : "pb-[max(24px,env(safe-area-inset-bottom))]",
          )}
        >
          {footer}
          {below}
        </div>
      ) : null}
    </form>
  );
}

/** The red line with a warning icon, as under the wrong OTP (A3). */
export function ErrorLine({ className, children }) {
  if (!children) return null;
  return (
    <div
      role="alert"
      className={cn("flex items-center gap-[6px] text-small font-semibold text-late", className)}
    >
      <TriangleAlert aria-hidden="true" size={18} className="flex-none" />
      {children}
    </div>
  );
}

/**
 * The number already has an account: the red line, and the way to the login with the number
 * already typed in.
 */
export function TakenLine({ mobile, className }) {
  const t = useT();
  return (
    <div className={cn("flex flex-col", className)}>
      <ErrorLine className="items-start">{t("start.taken")}</ErrorLine>
      <Link
        to="/login"
        state={{ mobile }}
        className="flex h-[48px] items-center self-start text-strong text-ink underline underline-offset-4"
      >
        {t("start.login")}
      </Link>
    </div>
  );
}

/**
 * The sign-up OTP is too old to open the account: the red line, and the way back to step 1 with
 * the name and the number already typed in, where Next issues a fresh OTP.
 */
export function ExpiredLine({ name, mobile, className }) {
  const t = useT();
  return (
    <div className={cn("flex flex-col", className)}>
      <ErrorLine className="items-start">{t("start.otpExpired")}</ErrorLine>
      <Link
        to="/signup"
        state={{ name, mobile }}
        className="flex h-[48px] items-center self-start text-strong text-ink underline underline-offset-4"
      >
        {t("start.startAgain")}
      </Link>
    </div>
  );
}

/**
 * The team code as the server reads it (backend/src/routes/signup.ts normaliseTeamCode): upper
 * case, with every space and hyphen removed. "ab-12 cd" is "AB12CD"; only spaces is no code.
 */
export function normaliseTeamCode(raw) {
  return String(raw ?? "")
    .replace(/[\s-]/g, "")
    .toUpperCase();
}

/**
 * The four OTP boxes with one rule added: after a wrong OTP the red digits stay on screen, and the
 * next digit typed starts a new entry instead of changing one box and sending the rest again.
 * `error` is the line under the boxes; the parent clears it in `onChange`.
 */
export function OtpEntry({ value, onChange, onComplete, error, className }) {
  return (
    <div className={className}>
      <OtpBoxes value={value} onChange={onChange} onComplete={onComplete} error={error} autoFocus />
    </div>
  );
}
