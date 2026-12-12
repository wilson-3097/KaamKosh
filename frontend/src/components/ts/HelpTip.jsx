import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Icon } from "./Icon.jsx";

const LONG_PRESS_MS = 500;
const AUTO_CLOSE_MS = 4000;
const GAP = 4;
const EDGE = 8;

const BUBBLE = {
  position: "fixed",
  zIndex: 60,
  maxWidth: "230px",
  width: "max-content",
  padding: "9px 12px",
  borderRadius: "10px",
  background: "var(--ink, #101212)",
  color: "var(--paper, #fff)",
  fontSize: "var(--t13, 13px)",
  lineHeight: "1.35",
  fontWeight: "500",
  textAlign: "left",
  whiteSpace: "normal",
  pointerEvents: "none",
  border: "1px solid var(--line-strong, rgba(255,255,255,0.3))",
  boxShadow: "var(--sh-raise, 0 2px 8px rgba(0,0,0,0.25))",
};

/**
 * A small help bubble over its child; it overlays and never moves the page.
 * Opens on hover and keyboard focus, closes on Escape, a press outside, a scroll or leaving.
 * Default (a display icon): a tap toggles it too. `action` (the child is a button that does
 * something): a tap still only does the button's job; a long press opens the bubble instead and
 * swallows that press's click. While open, the text is the child's aria-describedby (the wrapper's, for
 * a display icon). The bubble is in the page only while open, so closed it adds no text to the page. `...rest` lands on the wrapper span.
 */
export function Tip({ text, action = false, focusable = true, children, ...rest }) {
  const id = useId();
  const wrap = useRef(null);
  const bubble = useRef(null);
  const press = useRef({ timer: 0, fired: false, type: "mouse", down: false });
  const hide = useRef(0);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  const close = useCallback(() => setOpen(false), []);
  const show = (autoClose) => {
    setOpen(true);
    clearTimeout(hide.current);
    if (autoClose) hide.current = setTimeout(close, AUTO_CLOSE_MS);
  };

  useLayoutEffect(() => {
    if (!open || !wrap.current || !bubble.current) return;
    const at = wrap.current.getBoundingClientRect();
    const box = bubble.current.getBoundingClientRect();
    const left = Math.max(
      EDGE,
      Math.min(at.left + at.width / 2 - box.width / 2, window.innerWidth - box.width - EDGE),
    );
    // Above the icon; below only when there is no room above.
    const above = at.top - GAP - box.height;
    const top = above < EDGE ? at.bottom + GAP : above;
    setPos({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === "Escape" && close();
    const onPointer = (event) => {
      if (!wrap.current?.contains(event.target)) close();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("scroll", close, true);
    };
  }, [open, close]);

  useEffect(
    () => () => {
      clearTimeout(press.current.timer);
      clearTimeout(hide.current);
    },
    [],
  );

  const cancelPress = () => clearTimeout(press.current.timer);
  const handlers = {
    onPointerEnter: (e) => e.pointerType === "mouse" && show(false),
    onPointerLeave: (e) => e.pointerType === "mouse" && close(),
    onFocus: () => {
      if (!press.current.down) show(false);
    },
    onBlur: close,
    onPointerDown: (e) => {
      const state = press.current;
      state.type = e.pointerType || "mouse";
      state.down = true;
      state.fired = false;
      if (action && state.type !== "mouse") {
        state.timer = setTimeout(() => {
          state.fired = true;
          show(true);
        }, LONG_PRESS_MS);
      }
    },
    onPointerUp: () => {
      press.current.down = false;
      cancelPress();
    },
    onPointerCancel: () => {
      press.current.down = false;
      cancelPress();
    },
    onContextMenu: (e) => {
      if (press.current.fired) e.preventDefault();
    },
    onClickCapture: (e) => {
      const state = press.current;
      if (state.fired) {
        state.fired = false;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (action) return;
      // A display icon may sit in a row that is a link: the tap shows the tip instead of leaving.
      e.preventDefault();
      e.stopPropagation();
      if (state.type === "mouse") show(false);
      else if (open) close();
      else show(true);
    },
  };

  const bubbleNode = open ? (
    <span ref={bubble} id={id} role="tooltip" style={{ ...BUBBLE, ...pos }}>
      {text}
    </span>
  ) : null;
  const child = action
    ? cloneElement(children, { "aria-describedby": open ? id : undefined })
    : children;
  return (
    <span
      {...rest}
      ref={wrap}
      {...handlers}
      {...(action || !focusable ? {} : { tabIndex: 0 })}
      aria-describedby={open && !action ? id : undefined}
      style={{
        position: "relative",
        display: "inline-flex",
        flex: "none",
        ...rest.style,
      }}
    >
      {child}
      {bubbleNode}
    </span>
  );
}

const BULB = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "44px",
  height: "44px",
  margin: "-9px",
  padding: "0",
  border: "0",
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
  borderRadius: "999px",
};

/**
 * A lightbulb button: 26px look in a 44px hit area; a tap opens the help text.
 * `chip`: the button is a state chip (children = its label) with a small bulb, one per card.
 */
export function HelpBulb({ text, style = {}, chip = false, children = "" }) {
  const look = chip
    ? {
        ...BULB,
        width: "auto",
        height: "auto",
        margin: 0,
        gap: "5px",
        padding: "0 6px 0 0",
        font: "inherit",
      }
    : BULB;
  return (
    <Tip
      text={text}
      focusable={false}
      style={{ color: "var(--muted, var(--ink-muted))", ...style }}
    >
      <button type="button" aria-label={chip ? undefined : text} style={look}>
        {chip ? children : null}
        <Icon name="lightbulb" size={chip ? 14 : 16} strokeWidth={1.75} />
      </button>
    </Tip>
  );
}
