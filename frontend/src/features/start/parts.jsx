import { TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BackButton, OtpBoxes } from "@/components/kk";
import { useIsWide } from "@/layouts/useIsWide.js";
import { cn } from "@/lib/utils.js";

/** "9000000001" is written "+91 90000 00001". */
export function fullNumber(mobile) {
  return `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`;
}

/** The words for a failed call on a start screen: a string key. */
export function errorKey(error) {
  if (error?.code === "bad_login") return "start.wrongOtp";
  if (error?.code === "slow_down") return "start.slowDown";
  if (error?.code === "network") return "reply.network";
  return "start.tryAgain";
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
        <div className={cn("flex-none px-[20px]", below ? "pb-[12px]" : "pb-[24px]")}>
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
 * The four OTP boxes with one rule added: after a wrong OTP the red digits stay on screen, and the
 * next digit typed starts a new entry instead of changing one box and sending the rest again.
 * `error` is the line under the boxes; the parent clears it in `onChange`.
 */
export function OtpEntry({ value, onChange, onComplete, error, className }) {
  const wrap = useRef(null);
  const restarted = useRef(false);
  const [jump, setJump] = useState(0);

  useEffect(() => {
    if (jump) wrap.current?.querySelectorAll("input")[1]?.focus();
  }, [jump]);

  const change = (next) => {
    restarted.current = false;
    if (error && value.length === 4 && next.length === 4) {
      const changed = [...next].flatMap((digit, index) => (digit === value[index] ? [] : [index]));
      if (changed.length <= 1) {
        restarted.current = true;
        onChange(next[changed[0] ?? 3]);
        setJump((n) => n + 1);
        return;
      }
    }
    onChange(next);
  };

  const complete = (digits) => {
    if (restarted.current) return;
    onComplete?.(digits);
  };

  return (
    <div ref={wrap} className={className}>
      <OtpBoxes value={value} onChange={change} onComplete={complete} error={error} autoFocus />
    </div>
  );
}
