import { Package } from "lucide-react";
import { Avatar, Card, CardRow, StatusMark } from "@/components/kk";
import { useLang, usePick, useT } from "@/i18n/index.jsx";
import { money } from "@/lib/format.js";
import { amountMark, isPartsCost, stamp } from "./meta.js";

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

/**
 * A parts cost: one quiet grey line with who and when. It has no avatar and no amount of its own
 * size, so it does not read as a second charge. A sentence that was only a parts cost may also
 * have set the job's status ("wire for 90, the work is done"): that mark sits on the line.
 */
function PartsCost({ item }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const removed = Boolean(item.deleted_at);
  const has = item.amount !== null && item.amount !== undefined;
  const words = has ? t("job.partsCost", { amount: money(item.amount) }) : pick.line(item.text);
  // A sentence that was only a parts cost: its own words, under the line.
  const said = has && !removed ? pick.line(item.said) : "";
  const Words = removed ? "s" : "span";
  return (
    <CardRow className="items-center gap-3 py-3" data-update={item.id} data-parts-cost="">
      <span className="flex size-[36px] flex-none items-center justify-center text-ink-2">
        <Package aria-hidden="true" size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <Words className="tabular text-small text-ink-2">{words}</Words>
        {said ? <span className="text-small text-ink-2">{said}</span> : null}
        {item.status && !removed ? (
          <span className="flex">
            <StatusMark kind={item.status} />
          </span>
        ) : null}
      </span>
      <span className="tabular flex-none text-small text-ink-2">
        {removed ? (
          <span className="font-semibold text-late">{t("status.removed")}</span>
        ) : (
          stamp(pick, lang, item, "author", item.at)
        )}
      </span>
    </CardRow>
  );
}

/**
 * One update: who and when, the sentence as said, the amount. A removed one stays, struck through.
 * A row with no sentence (a Paid tap) is its amount and mark alone; with no amount either (the
 * job had no total), the Paid mark alone.
 */
function Entry({ item }) {
  const t = useT();
  const pick = usePick();
  const { lang } = useLang();
  const removed = Boolean(item.deleted_at);
  const text = pick.line(item.text) || pick.line(item.work);
  const has = item.amount !== null && item.amount !== undefined;
  // A removed row with no sentence still says what was removed: its amount.
  const struck = text || (has ? money(item.amount) : "");
  const bareMark = !text && !has ? amountMark(item) : null;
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
          struck ? (
            <s className="tabular text-body text-ink-2">{struck}</s>
          ) : null
        ) : text ? (
          <div className="text-body">{text}</div>
        ) : null}
        {removed ? null : <Amount item={item} />}
        {!removed && bareMark ? (
          <div className="mt-1 flex">
            <StatusMark kind={bareMark} />
          </div>
        ) : null}
      </div>
    </CardRow>
  );
}

/** The updates of a job, newest first, in one card (canvas C3, G6, H3). Nothing when there are none. */
export default function Timeline({ items }) {
  if (items.length === 0) return null;
  return (
    <Card className="mt-4">
      {items.map((item) =>
        isPartsCost(item) ? (
          <PartsCost key={item.id} item={item} />
        ) : (
          <Entry key={item.id} item={item} />
        ),
      )}
    </Card>
  );
}
