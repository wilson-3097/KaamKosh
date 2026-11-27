import { Avatar, Card, CardRow, StatusMark } from "@/components/kk";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { amountMark, stamp } from "./meta.js";

/** The amount of an update: with its mark, or after a correction with the old amount struck. */
function Amount({ item }) {
  const t = useT();
  const pick = usePick();
  if (item.amount === null || item.amount === undefined) return null;
  const corrected = item.old_amount !== null && item.old_amount !== undefined;
  const mark = corrected ? null : amountMark(item);
  const changer = pick.field(item, "changed_by");
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      <span className="tabular text-strong">{money(item.amount)}</span>
      {corrected ? (
        <>
          <s className="tabular text-small text-ink-2">{money(item.old_amount)}</s>
          {changer ? (
            <span className="text-small text-ink-2">{t("job.changedBy", { name: changer })}</span>
          ) : null}
        </>
      ) : null}
      {mark ? <StatusMark kind={mark} /> : null}
    </div>
  );
}

/** One update: who and when, the sentence as said, the amount. A removed one stays, struck through. */
function Entry({ item }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const removed = Boolean(item.deleted_at);
  const text = pick.line(item.text);
  return (
    <CardRow className="items-start gap-3" data-update={item.id}>
      <Avatar name={pick.field(item, "author")} size={36} tone="sunken" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <div className="tabular text-small text-ink-2">
            {stamp(pick, lang, item, "author", item.at)}
          </div>
          <div className="flex-1" />
          {removed ? (
            <span className="text-small font-semibold text-late">{t("status.removed")}</span>
          ) : null}
        </div>
        {removed ? (
          <s className="text-body text-ink-2">{text}</s>
        ) : (
          <div className="text-body">{text}</div>
        )}
        {removed ? null : <Amount item={item} />}
      </div>
    </CardRow>
  );
}

/** The updates of a job, newest first, in one card (canvas C3, G6, H3). Nothing when there are none. */
export default function Timeline({ items }) {
  if (items.length === 0) return null;
  return (
    <Card className="mt-4">
      {items.map((item) => (
        <Entry key={item.id} item={item} />
      ))}
    </Card>
  );
}
