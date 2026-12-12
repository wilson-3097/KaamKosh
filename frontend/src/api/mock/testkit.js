// Shared by the mock's tests: a fresh world and a way to log in as one of the five people.

import { api, setToken } from "../index.js";
import { resetMock, setMockNow } from "./index.js";

export const PEOPLE = {
  imran: ["9000000001", "111111"],
  meena: ["9000000002", "222222"],
  raju: ["9000000003", "333333"],
  salim: ["9000000004", "444444"],
  deepak: ["9000000005", "555555"],
};

/** Thu 26 Nov 2026, 4:00 pm in India: the "today" of the drawings. */
export const CANVAS_NOW = new Date("2026-11-26T10:30:00Z");

export function freshWorld(at = CANVAS_NOW) {
  setMockNow(at);
  resetMock();
  setToken(null);
}

export async function loginAs(who) {
  const [mobile, otp] = PEOPLE[who];
  const session = await api.login({ mobile, otp });
  setToken(session.token);
  return session;
}

export const type = (text, extra = {}) =>
  api.say({ screen: "jobs", source: "typed", text, ...extra });

/** Await a call that must fail, and return its ApiError. */
export async function failure(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to fail");
}
