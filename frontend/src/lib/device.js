// What this device remembers about the person: the mobile number, for the account menu. The API
// does not send it back after login, so it is kept here at login and sign-up and dropped at logout.
import { readStored, writeStored } from "@/lib/storage.js";

const KEY = "kk.mobile";

/** Keep the ten-digit number that was just used to log in or sign up. */
export function rememberMobile(mobile) {
  const digits = String(mobile ?? "")
    .replace(/\D/g, "")
    .slice(-10);
  writeStored(KEY, digits.length === 10 ? digits : null);
}

/** The kept number, or "" when unknown. */
export function readMobile() {
  const value = readStored(KEY, "");
  return typeof value === "string" ? value : "";
}

/** Drop it at logout. */
export function forgetMobile() {
  writeStored(KEY, null);
}
