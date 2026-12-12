import { useLang, useT } from "@/i18n/index.jsx";
import { confirmText } from "./list/confirmText.ts";
import { DeleteConfirm } from "./list/DeleteConfirm.tsx";
import type { BulkDelete } from "./list/useBulkDelete.ts";

type T = (key: string, vars?: Record<string, unknown>) => string;

/** The confirm of a bulk delete, drawn from the hook's state. */
export function BulkConfirm({ bulk, name }: { bulk: BulkDelete; name: string }) {
  const t = useT() as T;
  const { lang } = useLang();
  const text = confirmText(t, lang, name, bulk.ticked);
  return (
    <DeleteConfirm
      open={bulk.asking}
      onClose={bulk.closeAsk}
      {...text}
      cancel={t("action.cancel")}
      busy={bulk.busy}
      problem={bulk.problem}
      onConfirm={bulk.confirm}
    />
  );
}
