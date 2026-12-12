import { useContext, useEffect, useRef } from "react";
import { Icon } from "@/components/ts/Icon.jsx";
import { VoiceContext } from "@/features/voice/VoiceProvider.jsx";
import { useT } from "@/i18n/index.jsx";

const HOLD_MS = 350; // a press shorter than this is a tap

/**
 * The raised round mic of the phone's bottom bar. A tap starts the turn (the voice flow opens and its Stop ends it);
 * a real hold sends on release; Space and Enter hold too. While it is on screen it is the voice loop's dock.
 */
export default function MicButton() {
  const t = useT();
  // No provider (a shell drawn alone in a test): the button draws and does nothing.
  const { attachDock, startListening, stopListening }: Record<string, (() => void) | undefined> =
    useContext(VoiceContext) ?? {};
  const pressedAt = useRef(0);
  useEffect(() => attachDock?.(), [attachDock]);

  const start = () => {
    pressedAt.current = Date.now();
    startListening?.();
  };
  const end = () => {
    if (Date.now() - pressedAt.current >= HOLD_MS) stopListening?.();
  };
  return (
    <button
      type="button"
      className="kk-mic"
      data-dock-primary=""
      aria-label={t("nav.bar.speak", undefined)}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        start();
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
        end();
      }}
      onPointerCancel={end}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") end();
      }}
    >
      <Icon name="mic" size={28} stroke="#fff" strokeWidth={2.25} style={undefined} />
    </button>
  );
}
