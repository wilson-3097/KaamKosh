import { Avatar } from "@/components/ts/Avatar.jsx";
import { useT } from "@/i18n/index.jsx";
import "./styles.js";

type T = (key: string, vars?: Record<string, unknown>) => string;

/** "Sector 12 · 9 jobs": the place (when saved) and how many jobs. */
export function subLine(t: T, place: string | null | undefined, count: number): string {
  const jobs = t(count === 1 ? "r3.customer.oneJob" : "r3.customer.nJobs", { n: count });
  return place ? `${place} · ${jobs}` : jobs;
}

/** The avatar, the name and "place · N jobs": nothing else (no Edit, no Call, no money). */
export function CustomerHead({
  name,
  phone,
  sub,
  size = 46,
  className = "cj-who",
}: {
  name: string;
  phone: string | null | undefined;
  sub: string;
  size?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      <Avatar
        name={name}
        photo={null}
        phone={phone}
        size={48}
        style={{ width: size, height: size, fontSize: size > 40 ? 17 : 14 }}
      />
      <div>
        <h2>{name}</h2>
        <small>{sub}</small>
      </div>
    </div>
  );
}

/** "No jobs left for Patil ji", with Back to jobs. */
export function NoJobsLeft({ name, onBack }: { name: string; onBack: () => void }) {
  const t = useT() as T;
  return (
    <div className="cj-empty">
      <div className="ei">
        <svg viewBox="0 0 24 24" width="26" height="26" className="jd-i" aria-hidden="true">
          <rect x="4" y="9" width="12" height="10" rx="2" />
          <path d="M8 5h10a2 2 0 0 1 2 2v8" />
        </svg>
      </div>
      <h3>{t("cp.empty", { name })}</h3>
      <p>{t("cp.emptyNote")}</p>
      <button type="button" className="jd-btn pri" onClick={onBack}>
        {t("cp.emptyBack")}
      </button>
    </div>
  );
}
