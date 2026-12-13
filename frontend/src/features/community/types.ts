// The Community API contract (GET /api/community and friends).

export type Person = {
  user_id: number;
  name: string;
  trade: string;
  area: string;
  phone: string | null;
  free: boolean;
};
export type Rate = {
  item: string;
  low: number;
  high: number;
  yours: number | null;
  verdict: "over" | "under" | "in" | null;
  diff: number;
};
export type Offer = {
  id: number;
  text: string;
  trade: string;
  area: string;
  day: string;
  by: Person;
  status: "open" | "taken";
  mine: boolean;
  taken_by_me: boolean;
  customer: string | null;
  taker?: Person | null;
};
export type Part = {
  id: number;
  text: string;
  price_text: string | null;
  by: Person;
  mine: boolean;
};
export type Ask = {
  id: number;
  text: string;
  by: Person;
  mine: boolean;
  have: Person[];
  i_have: boolean;
};
export type Community = {
  area: string;
  members: number;
  sample: boolean;
  me: {
    user_id: number;
    name: string;
    trade: string;
    area: string;
    free: boolean;
    show_phone: boolean;
    can_offer: boolean;
  };
  jobs_today: number;
  rates: { parts: Rate[]; labour: Rate[] };
  offers: Offer[];
  my_offers: Offer[];
  my_open_jobs: { job_id: number; work: string; customer: string }[];
  parts: Part[];
  asks: Ask[];
  people: Person[];
};
export type Profile = Person & {
  does: string;
  since: string;
  shared: { taken: number; given: number };
  parts: { id: number; text: string; price_text: string | null }[];
};
export type Action = {
  id: "service_due" | "parts_over" | "rate_under" | "share_work";
  count?: number;
  amount?: number;
  item?: string;
  low?: number;
  high?: number;
  yours?: number;
  diff?: number;
};
export type Post = {
  kind: "job_offer" | "part_have" | "part_ask";
  text: string;
  price_text?: string;
  job_id?: number;
};
export type Section = "rates" | "work" | "parts" | "people";
