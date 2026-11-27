import PhoneShell from "@/layouts/PhoneShell.jsx";
import { useIsWide } from "@/layouts/useIsWide.js";
import WebShell from "@/layouts/WebShell.jsx";

export { PhoneShell, useIsWide, WebShell };

/**
 * The frame of every signed-in page. `section` is "jobs" | "summary" | "mywork".
 * On the phone the `footer` is pinned under the scrolling body. On the web the footer is
 * not drawn: a web page places its own text box inside its left column.
 */
export function AppShell({ section, footer, children }) {
  const wide = useIsWide();
  if (wide) return <WebShell section={section}>{children}</WebShell>;
  return (
    <PhoneShell section={section} footer={footer}>
      {children}
    </PhoneShell>
  );
}
