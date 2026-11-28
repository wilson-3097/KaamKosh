import { useRef, useState } from "react";
import { Avatar } from "../Avatar.jsx";
import { Icon } from "../Icon.jsx";
import { ICON_NODES } from "../iconNodes.js";
import { Modal } from "../Modal.jsx";
import { Popover } from "../Popover.jsx";
import { FONT, SCRIM, TONE, TONE_DARK } from "../tokens.js";
import { VisuallyHidden } from "../VisuallyHidden.jsx";
import { GalleryCell, GallerySection } from "./GallerySection.jsx";

const ICON_CELL = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "6px",
  width: "88px",
  font: "var(--text-body-sm)",
  color: "var(--ink-muted)",
};
const SWATCH = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "32px",
  padding: "0 10px",
  boxSizing: "border-box",
  borderRadius: "6px",
  fontSize: "14px",
  fontWeight: "500",
};
const BUTTON = {
  height: "40px",
  padding: "0 14px",
  border: "1px solid var(--line)",
  borderRadius: "8px",
  background: "var(--surface)",
  color: "var(--ink)",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: "500",
  cursor: "pointer",
};
const DEMO_HOST = {
  position: "relative",
  width: "390px",
  height: "240px",
  background: "var(--surface-subtle)",
  borderRadius: "12px",
  overflow: "hidden",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const DEMO_SHEET = {
  position: "absolute",
  left: "0",
  right: "0",
  bottom: "0",
  background: "var(--surface)",
  borderRadius: "16px 16px 0 0",
  padding: "20px",
  display: "flex",
  flexDirection: "column",
  gap: "12px",
  fontFamily: FONT,
  color: "var(--ink)",
};
const MENU = {
  position: "absolute",
  top: "48px",
  left: "0",
  width: "220px",
  background: "var(--surface)",
  borderRadius: "12px",
  border: "1px solid var(--line)",
  boxShadow: "var(--shadow-md)",
  padding: "12px",
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  fontFamily: FONT,
  color: "var(--ink)",
};

function ModalDemo() {
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState(null);
  return (
    <div ref={setHost} style={DEMO_HOST}>
      <button type="button" style={BUTTON} onClick={() => setOpen(true)}>
        Open the modal
      </button>
      <Modal open={open} onClose={() => setOpen(false)} host={host} label="Demo" scrim={SCRIM}>
        <div style={DEMO_SHEET}>
          <span style={{ fontSize: "17px", fontWeight: "600" }}>Focus stays in here</span>
          <button type="button" style={BUTTON} onClick={() => setOpen(false)}>
            Close
          </button>
        </div>
      </Modal>
    </div>
  );
}

function PopoverDemo() {
  const [open, setOpen] = useState(false);
  const anchor = useRef(null);
  return (
    <div style={{ position: "relative", width: "240px", height: "140px" }}>
      <button
        ref={anchor}
        type="button"
        style={BUTTON}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        Open the popover
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        aria-label="Demo"
        style={MENU}
      >
        <button type="button" style={BUTTON}>
          First
        </button>
        <button type="button" style={BUTTON} onClick={() => setOpen(false)}>
          Main
        </button>
      </Popover>
    </div>
  );
}

/** Kit parts shared by both platforms: icons, tones, avatars, hidden text, modal and popover. */
export default function GalleryShared() {
  return (
    <>
      <GallerySection id="icons" title="Icon" lift="generated from every artboard">
        {Object.keys(ICON_NODES).map((name) => (
          <div key={name} style={ICON_CELL}>
            <Icon name={name} size={24} stroke="var(--ink)" strokeWidth={1.75} />
            {name}
          </div>
        ))}
      </GallerySection>
      <GallerySection id="tones" title="TONE and TONE_DARK">
        {Object.entries(TONE).map(([name, tone]) => (
          <GalleryCell key={name} caption={name}>
            <span
              style={{
                ...SWATCH,
                border: `1px solid ${tone.line}`,
                background: tone.soft,
                color: tone.text,
              }}
            >
              {name}
            </span>
          </GalleryCell>
        ))}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "16px",
            padding: "16px",
            background: "var(--shell)",
            borderRadius: "12px",
          }}
        >
          {Object.entries(TONE_DARK).map(([name, tone]) => (
            <span
              key={name}
              style={{
                ...SWATCH,
                border: `1px solid ${tone.line}`,
                background: tone.soft,
                color: tone.text,
              }}
            >
              {name}
            </span>
          ))}
        </div>
      </GallerySection>
      <GallerySection
        id="avatar"
        title="Avatar"
        lift="en-imran-jobs, en-web-imran-menu, en-web-raju-job141, en-web-meena-home"
      >
        {[48, 40, 36, 32, 28].map((size) => (
          <GalleryCell key={size} caption={`size ${size}`}>
            <Avatar name="Imran" size={size} />
          </GalleryCell>
        ))}
        <GalleryCell caption="Devanagari letter">
          <Avatar name="राजू" size={40} />
        </GalleryCell>
      </GallerySection>
      <GallerySection id="hidden" title="VisuallyHidden" lift="en-imran-chat">
        <div
          style={{ position: "relative", font: "var(--text-body-md)", color: "var(--ink-muted)" }}
        >
          <VisuallyHidden>Question</VisuallyHidden>A hidden label sits here, for screen readers
          only.
        </div>
      </GallerySection>
      <GallerySection id="modal" title="Modal and Popover" lift="behaviour only">
        <ModalDemo />
        <PopoverDemo />
      </GallerySection>
    </>
  );
}
