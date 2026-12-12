import assert from "node:assert/strict";
import { test } from "node:test";
import { createTwilio } from "./twilio.ts";

const ENV = {
  TWILIO_ACCOUNT_SID: "AC123",
  TWILIO_AUTH_TOKEN: "tok-secret",
  TWILIO_FROM: "+15005550006",
};
const PHONE = "9876543210";
const json = (body: unknown, status = 201) => new Response(JSON.stringify(body), { status });
const sent = () => json({ sid: "SM1", status: "queued" });

type Call = { url: string; headers: Record<string, string>; form: URLSearchParams };
function setup(
  answer: () => Response | Promise<Response>,
  env: Record<string, string> = ENV,
  timeoutMs?: number,
) {
  const calls: Call[] = [];
  const fetchFake = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      headers: init?.headers as Record<string, string>,
      form: new URLSearchParams(String(init?.body)),
    });
    return Promise.race([
      Promise.resolve().then(answer),
      new Promise<Response>((_, rej) =>
        init?.signal?.addEventListener("abort", () => rej(new Error("aborted"))),
      ),
    ]);
  }) as typeof fetch;
  const p = createTwilio(
    { env, fetch: fetchFake, now: () => new Date() },
    { code: () => "482915", timeoutMs },
  );
  return { p, calls };
}

test("send posts the message and returns a ref that holds no code", async () => {
  const { p, calls } = setup(sent);
  const r = await p.send(PHONE);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.expiresInS, 300);
  assert.ok(!r.ref.includes("482915"));
  assert.match(r.ref, /^h1:[0-9a-f]{32}:[0-9a-f]{64}$/);
  const c = calls[0];
  assert.equal(c?.url, "https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json");
  assert.equal(
    c?.headers.Authorization,
    `Basic ${Buffer.from("AC123:tok-secret").toString("base64")}`,
  );
  assert.equal(c?.headers["Content-Type"], "application/x-www-form-urlencoded");
  assert.equal(c?.form.get("To"), "+919876543210");
  assert.equal(c?.form.get("From"), "+15005550006");
  assert.equal(c?.form.get("MessagingServiceSid"), null);
  assert.match(c?.form.get("Body") ?? "", /482915/);
  assert.equal(await p.verify(r.ref, "482915"), "ok");
  assert.equal(await p.verify(r.ref, "000000"), "wrong");
  assert.equal(await p.verify(r.ref, " 482915 "), "ok");
});

test("a messaging service replaces From", async () => {
  const { p, calls } = setup(sent, { ...ENV, TWILIO_MESSAGING_SERVICE_SID: "MG9" });
  assert.ok((await p.send(PHONE)).ok);
  assert.equal(calls[0]?.form.get("MessagingServiceSid"), "MG9");
  assert.equal(calls[0]?.form.get("From"), null);
});

test("20429 and HTTP 429 mean wait", async () => {
  const a = setup(() => json({ code: 20429, message: "Too many requests", status: 429 }, 429));
  assert.deepEqual(await a.p.send(PHONE), { ok: false, reason: "wait" });
  const b = setup(() => json({ code: 20429 }, 400));
  assert.deepEqual(await b.p.send(PHONE), { ok: false, reason: "wait" });
});

test("every other failure is failed", async () => {
  const cases: (() => Response | Promise<Response>)[] = [
    () => json({ code: 20003, message: "Authenticate", status: 401 }, 401),
    () => json({ code: 21608, message: "unverified", status: 400 }, 400),
    () => json({ code: 21408, message: "region", status: 400 }, 400),
    () => json({ code: 21211, message: "invalid", status: 400 }, 400),
    () => new Response("boom", { status: 500 }),
    () => new Response("<html>", { status: 201 }),
    () => new Response("", { status: 200 }),
    () => json({ sid: "SM1", status: "failed" }),
    () => json({ sid: "SM1", status: "undelivered" }),
    () => json({ status: "queued" }),
    () => {
      throw new Error("network down 9876543210");
    },
  ];
  for (const answer of cases)
    assert.deepEqual(await setup(answer).p.send(PHONE), { ok: false, reason: "failed" });
});

test("a timeout is failed", async () => {
  const { p } = setup(() => new Promise<Response>(() => {}), ENV, 20);
  assert.deepEqual(await p.send(PHONE), { ok: false, reason: "failed" });
});

test("a ref that is not ours is failed, with no network call", async () => {
  const { p, calls } = setup(sent);
  for (const ref of ["", "garbage", "h1:abc", "h1:a:b", `h2:a:${"0".repeat(64)}`, "4567"])
    assert.equal(await p.verify(ref, "123456"), "failed", ref);
  assert.equal(calls.length, 0);
});
