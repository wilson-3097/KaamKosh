// Message Central VerifyNow over plain fetch. The vendor makes and checks the code; we never see it. Nothing here
// logs or throws a code, a phone number, the token or a URL (the validate call carries the code in its query).
import { OTP_CODE_DIGITS, OTP_TTL_S } from "../config.ts";
import type { OtpProvider, OtpSend, OtpVerify } from "./provider.ts";

export const MC_BASE = "https://cpaas.messagecentral.com";
const CALL_TIMEOUT_MS = 6000;
const TOKEN_MAX_AGE_MS = 23 * 3_600_000; // the vendor's token lasts 24 hours
const DEFAULT_TIMEOUT_S = 60;

type Reply = { status: number; json: Record<string, unknown> | null };
type Deps = {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  now: () => Date;
};

const asObj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const num = (v: unknown): number | null => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** The vendor's code for a reply: the body's responseCode (it may come with HTTP 200), else the data's own, else
 * the HTTP status. A non-200 body code wins over a 200 one. */
function codeOf(r: Reply): number {
  const top = num(r.json?.responseCode);
  const inner = num(asObj(r.json?.data)?.responseCode);
  if (top !== null && top !== 200) return top;
  if (inner !== null && inner !== 200) return inner;
  if (r.status < 200 || r.status >= 300) return r.status;
  return top ?? inner ?? r.status;
}

export function createMessageCentral(deps: Deps, opts: { timeoutMs?: number } = {}): OtpProvider {
  const timeoutMs = opts.timeoutMs ?? CALL_TIMEOUT_MS;
  let token: { value: string; at: number } | null = null;
  let fetching: Promise<string | null> | null = null;

  async function call(
    method: "GET" | "POST",
    path: string,
    query: Record<string, string>,
    authToken?: string,
  ): Promise<Reply | null> {
    try {
      const res = await deps.fetch(`${MC_BASE}${path}?${new URLSearchParams(query)}`, {
        method,
        headers: authToken ? { authToken } : {},
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await res.text();
      let json: Record<string, unknown> | null = null;
      try {
        json = asObj(JSON.parse(text));
      } catch {}
      return { status: res.status, json };
    } catch {
      return null; // a timeout or a network failure
    }
  }

  async function fetchToken(): Promise<string | null> {
    const r = await call("GET", "/auth/v1/authentication/token", {
      customerId: deps.env.MESSAGECENTRAL_CUSTOMER_ID?.trim() ?? "",
      key: deps.env.MESSAGECENTRAL_KEY?.trim() ?? "",
      scope: "NEW",
    });
    if (!r || r.status < 200 || r.status >= 300) return null;
    // The vendor's docs do not confirm where the token sits in the reply (their sample shows it null), so each
    // likely place is tried.
    const d = asObj(r.json?.data);
    for (const v of [r.json?.token, r.json?.authToken, d?.token, d?.authToken])
      if (typeof v === "string" && v !== "") return v;
    return null;
  }

  async function getToken(fresh: boolean): Promise<string | null> {
    if (!fresh && token && deps.now().getTime() - token.at < TOKEN_MAX_AGE_MS) return token.value;
    if (fetching) return fetching;
    token = null;
    fetching = fetchToken()
      .then((value) => {
        if (value) token = { value, at: deps.now().getTime() };
        return value;
      })
      .finally(() => {
        fetching = null;
      });
    return fetching;
  }

  /** An authorised call: a fresh token on a 401, then one retry. */
  async function authed(
    method: "GET" | "POST",
    path: string,
    query: Record<string, string>,
  ): Promise<Reply | null> {
    let t = await getToken(false);
    if (!t) return null;
    let r = await call(method, path, query, t);
    if (r?.status === 401) {
      t = await getToken(true);
      if (!t) return null;
      r = await call(method, path, query, t);
    }
    return r;
  }

  return {
    name: "messagecentral",
    async send(phone): Promise<OtpSend> {
      if (!/^\d{10}$/.test(phone)) return { ok: false, reason: "failed" };
      const r = await authed("POST", "/verification/v3/send", {
        countryCode: "91",
        flowType: "SMS",
        mobileNumber: phone,
        otpLength: String(OTP_CODE_DIGITS),
      });
      if (!r) return { ok: false, reason: "failed" };
      const code = codeOf(r);
      if (code === 506) return { ok: false, reason: "wait" };
      if (code === 800) return { ok: false, reason: "limited" };
      if (code !== 200) return { ok: false, reason: "failed" };
      const data = asObj(r.json?.data);
      const id = data?.verificationId;
      if ((typeof id !== "string" && typeof id !== "number") || String(id) === "")
        return { ok: false, reason: "failed" };
      const t = num(data?.timeout);
      const expiresInS = Math.min(t !== null && t > 0 ? t : DEFAULT_TIMEOUT_S, OTP_TTL_S);
      return { ok: true, ref: String(id), expiresInS };
    },
    async verify(ref, code): Promise<OtpVerify> {
      if (ref === "") return "failed";
      if (!new RegExp(`^\\d{${OTP_CODE_DIGITS}}$`).test(code)) return "wrong";
      const r = await authed("GET", "/verification/v3/validateOtp", {
        verificationId: ref,
        code,
      });
      if (!r) return "failed";
      const c = codeOf(r);
      if (c === 702) return "wrong";
      if (c === 705 || c === 703) return "expired";
      if (c !== 200) return "failed";
      return asObj(r.json?.data)?.verificationStatus === "VERIFICATION_COMPLETED" ? "ok" : "failed";
    },
  };
}
