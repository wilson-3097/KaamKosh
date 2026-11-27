// India time is UTC+5:30 all year. Fixed arithmetic only: no Intl and no machine time zone,
// because the container runs in UTC and a laptop does not.
const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

function toIstDayString(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function dayStartMs(day: string): number {
  return Date.parse(`${day}T00:00:00.000Z`);
}

/** "YYYY-MM-DD" in India time. */
export function istDay(d: Date): string {
  return toIstDayString(d.getTime() + IST_OFFSET_MS);
}

/** Calendar arithmetic on a day string. */
export function addDays(day: string, n: number): string {
  return toIstDayString(dayStartMs(day) + n * DAY_MS);
}

/** The UTC instant when that India day begins. */
export function istDayStartUtc(day: string): Date {
  return new Date(dayStartMs(day) - IST_OFFSET_MS);
}

export function iso(d: Date): string {
  return d.toISOString();
}
