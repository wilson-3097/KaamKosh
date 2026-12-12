// The "Raise the bill too?" question: money received would pass the bill. Its two choices come back as sentences that
// jobVoiceApply.ts reads (RAISE, KEEP). kn, bn, ta: draft, needs native review.
import type { Line } from "@kaamkosh/shared/strings";
import * as reply from "./reply.ts";
import type { Outcome } from "./types.ts";

export const KEEP = "keep bill and received";

export function raiseBill(paid: number, bill: number, jobId: number): Outcome {
  const choice = (title: Line, text: string) => ({
    title: title.en,
    title_t: title,
    subtitle: "",
    text,
    job_id: jobId,
  });
  return {
    reply: reply.receivedOverBill(paid, bill),
    card: {
      kind: "question",
      choices: [
        choice(
          { hi: "हाँ", en: "Yes", kn: "ಹೌದು", bn: "হ্যাঁ", ta: "ஆம்" },
          `raise bill and received to ${paid}`,
        ),
        choice({ hi: "नहीं", en: "No", kn: "ಇಲ್ಲ", bn: "না", ta: "இல்லை" }, KEEP),
      ],
    },
  };
}
