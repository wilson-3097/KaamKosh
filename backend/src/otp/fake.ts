// A test OTP provider: records what it was asked, accepts one code per ref, and can be told to fail.
import type { OtpProvider, OtpSend, OtpVerify } from "./provider.ts";

export type FakeOtp = OtpProvider & {
  sends: { phone: string; ref: string }[];
  verifies: { ref: string; code: string }[];
  /** The code a ref accepts (set by send; `code` unless changed). */
  codes: Map<string, string>;
  /** The next n sends answer this reason (n defaults to 1). */
  failSend(reason?: "wait" | "limited" | "failed", n?: number): void;
  /** The next n verifies answer this (n defaults to 1). */
  failVerify(result?: "failed" | "expired" | "wrong", n?: number): void;
};

export function fakeOtp(opts: { code?: string; expiresInS?: number } = {}): FakeOtp {
  const code = opts.code ?? "123456";
  const sendFails: ("wait" | "limited" | "failed")[] = [];
  const verifyFails: ("failed" | "expired" | "wrong")[] = [];
  const f: FakeOtp = {
    name: "fake",
    sends: [],
    verifies: [],
    codes: new Map(),
    failSend(reason = "failed", n = 1) {
      for (let i = 0; i < n; i++) sendFails.push(reason);
    },
    failVerify(result = "failed", n = 1) {
      for (let i = 0; i < n; i++) verifyFails.push(result);
    },
    async send(phone): Promise<OtpSend> {
      const reason = sendFails.shift();
      if (reason) return { ok: false, reason };
      const ref = `fake-${f.sends.length + 1}`;
      f.sends.push({ phone, ref });
      f.codes.set(ref, code);
      return { ok: true, ref, expiresInS: opts.expiresInS ?? 60 };
    },
    async verify(ref, typed): Promise<OtpVerify> {
      f.verifies.push({ ref, code: typed });
      const forced = verifyFails.shift();
      if (forced) return forced;
      return f.codes.get(ref) === typed ? "ok" : "wrong";
    },
  };
  return f;
}
