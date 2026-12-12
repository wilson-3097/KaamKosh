import type { ComponentType, ReactNode } from "react";
import { Modal } from "@/components/ts/Modal.jsx";
import { useColumnHost } from "@/layouts/columnHost.js";

const Base = Modal as unknown as ComponentType<Record<string, unknown> & { children: ReactNode }>;

const SCRIM = { position: "fixed", inset: 0, background: "rgba(16,18,18,.45)", zIndex: 2000 };

/** The app's Radix dialog (focus trap, Esc, scrim) with this page's scrim. Name it with `labelledBy` or `label`. */
export function ModalShell(props: {
  open: boolean;
  onClose: () => void;
  labelledBy?: string;
  label?: string;
  children: ReactNode;
}) {
  const host = useColumnHost() as HTMLElement | null;
  return <Base {...props} host={host ?? undefined} scrim={SCRIM} />;
}
