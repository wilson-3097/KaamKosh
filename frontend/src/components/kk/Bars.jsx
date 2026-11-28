import { ArrowRight, Keyboard, Mic, MicOff } from "lucide-react";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useT } from "@/i18n/index.jsx";
import { Button } from "./Button.jsx";
import { Note } from "./Card.jsx";
import { cn } from "./cn.js";
import { useWide } from "./useWide.js";

/** The strip pinned under a phone screen: paper, a hairline on top, clear of the home bar. */
export function BarFrame({ line = true, className, children }) {
  return (
    <div className="flex flex-none flex-col bg-paper">
      {line ? <div aria-hidden="true" className="h-px bg-line" /> : null}
      <div className={cn("flex items-center gap-3 px-4 pt-3 pb-safe", className)}>{children}</div>
    </div>
  );
}

/** The phone's bottom bar: the white Type pill and the wide voice-blue Speak pill, both 64px. */
export function BottomBar({ onType, onSpeak, className }) {
  const t = useT();
  return (
    <BarFrame className={className}>
      <Button
        variant="outline"
        size="pill"
        icon={Keyboard}
        iconSize={24}
        onClick={onType}
        className="flex-none gap-2 border-line-strong"
      >
        {t("action.type")}
      </Button>
      <Button
        variant="voice"
        size="pill"
        icon={Mic}
        onClick={onSpeak}
        className="min-w-0 flex-1 px-4"
      >
        {t("action.speak")}
      </Button>
    </BarFrame>
  );
}

const LINE = 26;
const ONE_LINE = 56;
const MAX_LINES = 3;

/**
 * The text box with its round black send button. The box starts at one line (56px) and grows to
 * three, then scrolls. Enter sends, Shift+Enter makes a new line. `onChange(text)` gets the text,
 * `onSubmit(text)` the trimmed text (never empty, never while `busy`).
 * `note` is a sentence shown above the box with a mic-off icon (the mic is blocked here).
 * `withSpeak` + `onSpeak` add the compact Speak pill at the end (the web row).
 * On the phone it draws the pinned bar around itself; on the web it is a bare row.
 */
export function TextBar({
  value = "",
  onChange,
  onSubmit,
  autoFocus,
  note,
  withSpeak,
  onSpeak,
  busy,
  placeholder,
  className,
}) {
  const t = useT();
  const wide = useWide();
  const box = useRef(null);
  const [height, setHeight] = useState(ONE_LINE);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the height follows the text
  useLayoutEffect(() => {
    const node = box.current;
    if (!node) return;
    node.style.height = `${ONE_LINE}px`;
    const wanted = node.scrollHeight + 3;
    const max = ONE_LINE + (MAX_LINES - 1) * LINE;
    const next = Math.max(ONE_LINE, Math.min(max, wanted));
    node.style.height = `${next}px`;
    setHeight(next);
  }, [value, wide]);

  const send = useCallback(() => {
    const text = value.trim();
    if (!text || busy) return;
    onSubmit?.(text);
  }, [value, busy, onSubmit]);

  const onKeyDown = (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  const hint = placeholder ?? t("field.typeHere");
  const row = (
    <>
      <textarea
        ref={box}
        rows={1}
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={onKeyDown}
        placeholder={hint}
        aria-label={hint}
        enterKeyHint="send"
        // biome-ignore lint/a11y/noAutofocus: the box opens because the user tapped Type
        autoFocus={autoFocus}
        style={{ height }}
        className={cn(
          "box-border min-w-0 flex-1 resize-none rounded-card border-[1.5px] bg-surface px-4",
          "py-[13.5px] text-body text-ink outline-none focus:border-ink",
          value ? "border-ink" : "border-line-strong",
        )}
      />
      <button
        type="button"
        onClick={send}
        disabled={busy}
        aria-label={t("parts.send")}
        aria-busy={busy ? true : undefined}
        className="inline-flex size-[56px] flex-none items-center justify-center rounded-full bg-ink text-white disabled:cursor-default disabled:opacity-50"
      >
        <ArrowRight aria-hidden="true" size={24} />
      </button>
      {withSpeak ? (
        <Button
          variant="voice"
          icon={Mic}
          iconSize={24}
          onClick={onSpeak}
          className="flex-none px-6"
        >
          {t("action.speak")}
        </Button>
      ) : null}
    </>
  );

  const banner = note ? (
    <Note icon={MicOff} iconSize={22} className="items-center [&>svg]:mt-0">
      {note}
    </Note>
  ) : null;

  if (wide) {
    return (
      <div className={cn("flex flex-none flex-col", className)}>
        {banner}
        <div className="flex flex-none items-end gap-3 pt-4 pb-6">{row}</div>
      </div>
    );
  }
  return (
    <div className={cn("flex flex-none flex-col bg-paper", className)}>
      {banner ? <div className="flex-none px-4 pb-3">{banner}</div> : null}
      <div aria-hidden="true" className="h-px bg-line" />
      <div className="flex items-end gap-3 px-4 pt-3 pb-safe">{row}</div>
    </div>
  );
}
