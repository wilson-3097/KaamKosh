import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { useT } from "@/i18n/index.jsx";
import { cn } from "./cn.js";

/** The round 48px back button of a pushed page. `to` makes it a link; else `onClick`. */
export function BackButton({ to, onClick, label, className, ...props }) {
  const t = useT();
  const shared = {
    "aria-label": label ?? t("parts.back"),
    className: cn(
      "inline-flex size-[48px] flex-none items-center justify-center rounded-full",
      "border-[1.5px] border-line-strong bg-surface text-ink",
      className,
    ),
    ...props,
  };
  const glyph = <ArrowLeft aria-hidden="true" size={24} />;
  if (to !== undefined) {
    return (
      <Link to={to} onClick={onClick} {...shared}>
        {glyph}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} {...shared}>
      {glyph}
    </button>
  );
}
