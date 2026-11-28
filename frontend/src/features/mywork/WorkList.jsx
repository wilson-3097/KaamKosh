import { Card, CardRow, StatusMark } from "@/components/kk";
import { useLang, usePick } from "@/i18n/index.jsx";
import { dueLabel, shortDate } from "@/lib/format.js";
import { cn } from "@/lib/utils.js";

/**
 * The card of finished work. `rows` are MyWork rows or Passport rows.
 * `open` is the public page: the date is always written out and the customer and vehicle are left
 * out, so the work line becomes the bold one. `beside` puts the stamp to the right (the web list).
 */
export default function WorkList({ rows, open = false, beside = false }) {
  const { lang } = useLang();
  const pick = usePick();

  return (
    <Card role="list">
      {rows.map((row, index) => {
        const who = open
          ? ""
          : [pick.field(row, "customer"), pick.field(row, "vehicle")].filter(Boolean).join(" · ");
        const work = pick.line(row.work);
        const bold = who || work;
        const quiet = who ? work : "";
        return (
          <CardRow
            key={row.job_id ?? index}
            role="listitem"
            className={beside ? "items-center gap-[16px]" : "flex-col gap-[2px]"}
          >
            <div className={cn("flex min-w-0 flex-col gap-[2px]", beside && "flex-1")}>
              <div className="text-small text-ink-2">
                {open ? shortDate(lang, row.at) : dueLabel(lang, row.at)}
              </div>
              {bold ? <div className="text-strong font-semibold">{bold}</div> : null}
              {quiet ? <div className="text-small text-ink-2">{quiet}</div> : null}
            </div>
            {beside ? (
              <StatusMark kind={row.stamp} />
            ) : (
              <div className="mt-[8px] flex">
                <StatusMark kind={row.stamp} />
              </div>
            )}
          </CardRow>
        );
      })}
    </Card>
  );
}
