import { Clock, History, Mic, TriangleAlert, Undo2, Volume2, WifiOff } from "lucide-react";
import { Dialog } from "radix-ui";
import { useEffect, useRef } from "react";
import { useT } from "@/i18n/index.jsx";
import { cn } from "./cn.js";
import { DoubtCircle, SavedTick } from "./icons.jsx";
import { useWide } from "./useWide.js";

/**
 * The phone's bottom sheet, built on a modal dialog: scrim, grab handle, radius 24 on top,
 * slides up in 200ms, never taller than the screen (it scrolls inside), clear of the home bar.
 * Focus stays inside; Escape and a tap on the scrim call `onClose`.
 * Name it with `labelledBy` (the id of its heading, see SheetHead `id`) or with a hidden `title`.
 */
export function Sheet({ open, onClose, children, labelledBy, title, className }) {
  const t = useT();
  return (
    <Dialog.Root
      open={Boolean(open)}
      onOpenChange={(next) => {
        if (!next) onClose?.();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay data-part="scrim" className="fixed inset-0 z-40 animate-fade-in bg-scrim" />
        <Dialog.Content
          aria-describedby={undefined}
          {...(labelledBy ? { "aria-labelledby": labelledBy } : {})}
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-dvh w-full max-w-[640px] flex-col",
            "animate-sheet-up overflow-y-auto overscroll-contain rounded-t-sheet bg-surface shadow-sheet",
            "px-5 pt-2 pb-[max(24px,env(safe-area-inset-bottom))] outline-none",
            className,
          )}
        >
          <Dialog.Title className="sr-only">{title ?? t("app.name")}</Dialog.Title>
          <span
            aria-hidden="true"
            className="mx-auto mb-4 block h-1 w-10 flex-none rounded-[2px] bg-line"
          />
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * The web's pop-up card: radius 24, 1px line border, padding 24, a soft shadow. No scrim and not
 * modal: the page stays live around it. It pins itself to the bottom of the nearest positioned
 * parent (the list column), 24px up. Escape calls `onClose` when one is given.
 * Opening it, or a new `focusKey` (its inside changed), moves the keyboard to its main button (the
 * last one), unless something inside already has it or the user is typing in a box elsewhere;
 * closing gives the keyboard back.
 */
export function Popup({ open, onClose, children, labelledBy, focusKey, className }) {
  const card = useRef(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new focusKey means a new inside
  useEffect(() => {
    const node = card.current;
    if (!open || !node) return;
    const active = document.activeElement;
    if (active && active !== node && node.contains(active)) return;
    // The page stays live beside the card: never pull the keyboard out of a box being typed in.
    if (active?.matches?.("input, textarea, select, [contenteditable='true']")) return;
    const buttons = node.querySelectorAll("button:not([disabled])");
    (buttons[buttons.length - 1] ?? node).focus({ preventScroll: true });
  }, [open, focusKey]);

  useEffect(() => {
    if (!open) return undefined;
    const before = document.activeElement;
    return () => {
      const now = document.activeElement;
      if (now && now !== document.body) return;
      if (before?.isConnected && before !== document.body) before.focus?.({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open || !onClose) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      ref={card}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-labelledby={labelledBy}
      data-part="popup"
      className={cn(
        "absolute inset-x-0 bottom-6 z-[5] flex max-h-[calc(100%-48px)] flex-col overflow-y-auto",
        "animate-fade-in rounded-sheet border border-line bg-surface p-6 shadow-popup outline-none",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A Sheet on the phone and a Popup on the web, with the same inside. */
export function Surface({ open, onClose, children, labelledBy, title, focusKey, className }) {
  const wide = useWide();
  if (wide) {
    return (
      <Popup
        open={open}
        onClose={onClose}
        labelledBy={labelledBy}
        focusKey={focusKey}
        className={className}
      >
        {children}
      </Popup>
    );
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      labelledBy={labelledBy}
      title={title}
      className={className}
    >
      {children}
    </Sheet>
  );
}

const BADGES = {
  saved: { look: "bg-ok text-white", icon: SavedTick },
  undo: { look: "bg-sunken text-ink", icon: Undo2 },
  info: { look: "bg-voice-tint text-voice", icon: History },
  history: { look: "bg-voice-tint text-voice", icon: History },
  mic: { look: "bg-voice-tint text-voice", icon: Mic },
  doubt: { look: "bg-wait-tint text-wait", icon: DoubtCircle },
  pending: { look: "bg-wait-tint text-wait", icon: Clock },
  error: { look: "bg-late-tint text-late", icon: TriangleAlert },
  network: { look: "bg-late-tint text-late", icon: WifiOff },
};

/** The 48px round badge at the head of a sheet. `kind` as in SheetHead. */
export function Badge({ kind = "info", className }) {
  const spec = BADGES[kind] ?? BADGES.info;
  const Icon = spec.icon;
  return (
    <span
      aria-hidden="true"
      data-badge={kind}
      className={cn(
        "inline-flex size-[48px] flex-none items-center justify-center rounded-full",
        spec.look,
        className,
      )}
    >
      <Icon size={26} />
    </span>
  );
}

/**
 * The head of a sheet or pop-up: a 48px badge, then a short bold `title` (22) or a sentence
 * `line` (18). With both, the line sits under the head as a second line.
 * `badge`: saved | undo | info | history | mic | doubt | pending | error | network.
 * `onStopVoice` adds the speaker button (on the web it shows only while `speaking`).
 * `id` lands on the heading so a Sheet can point at it with `labelledBy`.
 */
export function SheetHead({ badge = "info", title, line, onStopVoice, speaking, id, className }) {
  const t = useT();
  const wide = useWide();
  const showSpeaker = Boolean(onStopVoice) && (!wide || speaking);
  return (
    <div className={className}>
      <div className="flex items-start gap-3">
        <Badge kind={badge} />
        {title ? (
          <h2 id={id} className="m-0 min-w-0 flex-1 pt-2.5 text-heading font-semibold">
            {title}
          </h2>
        ) : (
          <p id={id} className="m-0 min-w-0 flex-1 pt-[11px] text-body">
            {line}
          </p>
        )}
        {showSpeaker ? (
          <button
            type="button"
            onClick={onStopVoice}
            aria-label={t("action.stopVoice")}
            aria-pressed={speaking ? true : undefined}
            className={cn(
              "-mr-3 inline-flex size-[48px] flex-none items-center justify-center rounded-full",
              speaking ? "text-ink" : "text-ink-2",
            )}
          >
            <Volume2 aria-hidden="true" size={22} />
          </button>
        ) : null}
      </div>
      {title && line ? <p className="m-0 mt-3 text-body">{line}</p> : null}
    </div>
  );
}

/** The space between a sheet's head and its inside (16px). */
export function SheetBody({ className, children }) {
  return <div className={cn("mt-4", className)}>{children}</div>;
}

/** The button row at the foot of a sheet: 12px apart, 20px down, every button the same width. */
export function SheetActions({ className, children }) {
  return (
    <div className={cn("mt-5 flex items-center gap-3 [&>*]:min-w-0 [&>*]:flex-1", className)}>
      {children}
    </div>
  );
}
