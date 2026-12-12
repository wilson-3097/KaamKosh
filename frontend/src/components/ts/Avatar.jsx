import { demoAvatar } from "@/lib/demoAvatar.ts";
import { initial } from "@/lib/format.js";

const BASE = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
};

// Each size is the whole verbatim string of its artboard.
// 48: the phone header button (en-imran-jobs). It has no flex: none, as drawn.
const SIZE_48 = {
  ...BASE,
  width: "48px",
  height: "48px",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  color: "var(--ink)",
  border: "0",
  fontFamily: "inherit",
  fontSize: "18px",
  fontWeight: "600",
  textDecoration: "none",
  cursor: "pointer",
};
// 40: the web account menu (en-web-imran-menu).
const SIZE_40 = {
  ...BASE,
  width: "40px",
  height: "40px",
  flex: "none",
  borderRadius: "999px",
  background: "var(--primary-soft)",
  color: "var(--ink)",
  fontSize: "19px",
  fontWeight: "600",
};
// 36: the web account pill and timeline (en-web-raju-job141).
const SIZE_36 = { ...SIZE_40, width: "36px", height: "36px", fontSize: "17px" };
// 32: the web Confirmed card (en-web-raju-job141).
const SIZE_32 = { ...SIZE_40, width: "32px", height: "32px", fontSize: "15px" };
// 28: web table cells, board cards, team rows (en-web-meena-home).
const SIZE_28 = { ...SIZE_40, width: "28px", height: "28px", fontSize: "13px" };

const BY_SIZE = { 48: SIZE_48, 40: SIZE_40, 36: SIZE_36, 32: SIZE_32, 28: SIZE_28 };

/**
 * The round letter of a person, or their photo (`photo`, a data: URL), else the demo avatar of `phone`. `as` is "span" (default), "button" or a router Link; `rest` goes to
 * that element (aria-label, onClick, to, ...). Only sizes 48, 40, 36, 32 and 28 are drawn.
 */
export function Avatar({ name, photo, phone, size = 36, as: Tag = "span", style, ...rest }) {
  const base = BY_SIZE[size] ?? SIZE_36;
  const src = photo || demoAvatar(phone);
  const props =
    Tag === "button"
      ? {
          type: "button",
          ...rest,
          className: rest.className ? `kk-btn-reset ${rest.className}` : "kk-btn-reset",
        }
      : rest;
  return (
    <Tag data-part="avatar" style={style ? { ...base, ...style } : base} {...props}>
      {src ? (
        <img
          src={src}
          alt=""
          style={{ width: "100%", height: "100%", borderRadius: "999px", objectFit: "cover" }}
        />
      ) : (
        initial(name)
      )}
    </Tag>
  );
}
