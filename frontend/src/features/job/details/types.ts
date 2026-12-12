export type T = (key: string, vars?: Record<string, unknown>) => string;

/** The JobDetail of the API seam (see api/types.js), read by field. */
// biome-ignore lint/suspicious/noExplicitAny: a plain API object, as the other job parts read it
export type Detail = any;

/** What the details need to know about the person looking: money is the shop's, statuses are a team's. */
export interface Viewer {
  /** Not a technician: sees money (tiles, bill, cost, payment, stamp) and may edit it. */
  money: boolean;
  /** A solo worker: no team statuses (finished, waiting for parts) in the timeline. */
  solo: boolean;
}
