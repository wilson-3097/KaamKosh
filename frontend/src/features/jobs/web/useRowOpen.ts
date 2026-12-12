import type { MouseEvent } from "react";
import { useNavigate } from "react-router-dom";

/**
 * A click on a job row opens the job. The name Link inside stays the real, keyboard-reachable link (Enter works,
 * a new tab works); a click on any other link or button, or one that ends a text selection, is left alone.
 */
export function useRowOpen(from: string): (jobId: number) => (event: MouseEvent) => void {
  const navigate = useNavigate();
  return (jobId) => (event) => {
    if ((event.target as HTMLElement).closest("a, button, input, select, textarea")) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (window.getSelection()?.toString()) return;
    navigate(`/jobs/${jobId}`, { state: { from } });
  };
}
