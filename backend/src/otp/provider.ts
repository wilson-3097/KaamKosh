// The seam between the routes and an SMS provider. The demo mode has no provider (null): its code path is the old one.
import type { Deps } from "../app.ts";
import { otpMode } from "../config.ts";
import { createMessageCentral } from "./messagecentral.ts";
import { createTwilio } from "./twilio.ts";

/** wait: asked again too soon; limited: the provider's own cap for the number; failed: anything else. */
export type OtpSend =
  | { ok: true; ref: string; expiresInS: number }
  | { ok: false; reason: "wait" | "limited" | "failed" };
/** failed: the provider could not be asked, so the try is not counted. */
export type OtpVerify = "ok" | "wrong" | "expired" | "failed";

export interface OtpProvider {
  readonly name: string;
  /** phone: 10 digits, no country code. Never throws. */
  send(phone: string): Promise<OtpSend>;
  /** Never throws. */
  verify(ref: string, code: string): Promise<OtpVerify>;
}

const built = new WeakMap<object, OtpProvider>();

/** The provider for this environment, or null in demo mode. An injected one (a test's) is used when the mode is
 * real; otherwise the Twilio or Message Central provider is built once per Deps object from its env and fetch. */
export function otpProviderOf(
  deps: Pick<Deps, "env" | "fetch" | "now"> & { otp?: OtpProvider },
): OtpProvider | null {
  if (otpMode(deps.env) === "demo") return null;
  if (deps.otp) return deps.otp;
  let p = built.get(deps);
  if (!p) {
    p = otpMode(deps.env) === "twilio" ? createTwilio(deps) : createMessageCentral(deps);
    built.set(deps, p);
  }
  return p;
}
