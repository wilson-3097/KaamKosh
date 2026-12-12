// Twilio Programmable Messaging (the SMS Message resource) over plain fetch. We make the code and keep only a salted
// hash of it in the ref; Twilio just carries the text. Nothing here logs or throws a code, a phone number, the auth
// token or a URL.
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { OTP_CODE_DIGITS, OTP_TTL_S } from "../config.ts";
import type { OtpProvider, OtpSend, OtpVerify } from "./provider.ts";

const CALL_TIMEOUT_MS = 6000;
const TWILIO_WAIT_CODE = 20429; // too many requests

type Deps = {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  now: () => Date;
};

const sha256Hex = (s: string) => createHash("sha256").update(s).digest("hex");
const makeCode = () => String(randomInt(0, 10 ** OTP_CODE_DIGITS)).padStart(OTP_CODE_DIGITS, "0");

export function createTwilio(
  deps: Deps,
  opts: { timeoutMs?: number; code?: () => string } = {},
): OtpProvider {
  const timeoutMs = opts.timeoutMs ?? CALL_TIMEOUT_MS;
  const newCode = opts.code ?? makeCode;

  return {
    name: "twilio",
    async send(phone): Promise<OtpSend> {
      const failed: OtpSend = { ok: false, reason: "failed" };
      try {
        if (!/^\d{10}$/.test(phone)) return failed;
        const sid = deps.env.TWILIO_ACCOUNT_SID?.trim() ?? "";
        const token = deps.env.TWILIO_AUTH_TOKEN?.trim() ?? "";
        const service = deps.env.TWILIO_MESSAGING_SERVICE_SID?.trim() ?? "";
        const from = deps.env.TWILIO_FROM?.trim() ?? "";
        if (!sid || !token || (!service && !from)) return failed;
        const code = newCode();
        const form = new URLSearchParams({
          To: `+91${phone}`,
          Body: `Your KaamKosh code is ${code}. It is valid for 5 minutes.`,
        });
        if (service) form.set("MessagingServiceSid", service);
        else form.set("From", from);
        const res = await deps.fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
          {
            method: "POST",
            headers: {
              Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: form,
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
        const text = await res.text();
        let json: Record<string, unknown> | null = null;
        try {
          const v: unknown = JSON.parse(text);
          if (v !== null && typeof v === "object" && !Array.isArray(v))
            json = v as Record<string, unknown>;
        } catch {}
        const errCode = Number(json?.code);
        if (res.status === 429 || errCode === TWILIO_WAIT_CODE)
          return { ok: false, reason: "wait" };
        if (res.status !== 200 && res.status !== 201) return failed;
        const status = json?.status;
        if (typeof json?.sid !== "string" || json.sid === "") return failed;
        if (status === "failed" || status === "undelivered") return failed;
        const salt = randomBytes(16).toString("hex");
        return {
          ok: true,
          ref: `h1:${salt}:${sha256Hex(`${salt}:${code}`)}`,
          expiresInS: OTP_TTL_S,
        };
      } catch {
        return failed; // a timeout or a network failure
      }
    },
    async verify(ref, code): Promise<OtpVerify> {
      try {
        const parts = ref.split(":");
        const [tag, salt, hash] = parts;
        if (parts.length !== 3 || tag !== "h1" || !salt || !hash || !/^[0-9a-f]{64}$/.test(hash))
          return "failed";
        const want = Buffer.from(hash, "hex");
        const got = Buffer.from(sha256Hex(`${salt}:${code.trim()}`), "hex");
        return want.length === got.length && timingSafeEqual(want, got) ? "ok" : "wrong";
      } catch {
        return "failed";
      }
    },
  };
}
