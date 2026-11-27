import { createPortal } from "react-dom";
import { useIsWide } from "@/layouts/index.jsx";

/**
 * Where a pop-up opened from the job lands. On the phone a sheet finds its own place. On the web
 * the pop-up card belongs over the text box of the list column, so it is sent to `host` (an
 * element inside that column) when the page gives one.
 */
export default function Overlay({ host, children }) {
  const wide = useIsWide();
  return wide && host ? createPortal(children, host) : children;
}
