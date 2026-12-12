import assert from "node:assert/strict";
import { test } from "node:test";
import { createMessageCentral, MC_BASE } from "./messagecentral.ts";
import { otpProviderOf } from "./provider.ts";

const ENV = { MESSAGECENTRAL_CUSTOMER_ID: "C-1234", MESSAGECENTRAL_KEY: "S0VZ+/==" };
const PHONE = "9876543210";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const tokenOk = (t = "tok-1") => json({ status: 200, token: t });
const sendOk = (extra: Record<string, unknown> = {}) =>
  json({
    responseCode: 200,
    message: "SUCCESS",
    data: { verificationId: 4567, timeout: "60", ...extra },
  });
const done = () =>
  json({ responseCode: 200, data: { verificationStatus: "VERIFICATION_COMPLETED" } });

type Call = { url: string; method: string; auth: string | undefined };
function setup(answer: (url: string, n: number) => Response | Promise<Response>) {
  const calls: Call[] = [];
  let ms = Date.parse("2026-12-12T06:00:00Z");
  const fetchFake = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({
      url,
      method: init?.method ?? "GET",
      auth: (init?.headers as Record<string, string> | undefined)?.authToken,
    });
    return answer(url, calls.length);
  }) as typeof fetch;
  const p = createMessageCentral({ env: ENV, fetch: fetchFake, now: () => new Date(ms) });
  return {
    p,
    calls,
    advance: (n: number) => (ms += n),
    tokens: () => calls.filter((c) => c.url.includes("/token")),
  };
}
const route =
  (map: { token?: () => Response; send?: () => Response; verify?: () => Response }) =>
  (url: string) =>
    url.includes("/token")
      ? (map.token ?? tokenOk)()
      : url.includes("/send")
        ? (map.send ?? sendOk)()
        : (map.verify ?? done)();

test("send asks for six digits with the token and returns the ref and expiry", async () => {
  const { p, calls } = setup(route({}));
  const r = await p.send(PHONE);
  assert.deepEqual(r, { ok: true, ref: "4567", expiresInS: 60 });
  const tok = new URL(calls[0]?.url ?? "");
  assert.equal(tok.origin, MC_BASE);
  assert.equal(tok.searchParams.get("customerId"), "C-1234");
  assert.equal(tok.searchParams.get("key"), "S0VZ+/==");
  assert.equal(tok.searchParams.get("scope"), "NEW");
  const send = new URL(calls[1]?.url ?? "");
  assert.equal(calls[1]?.method, "POST");
  assert.equal(calls[1]?.auth, "tok-1");
  assert.equal(send.pathname, "/verification/v3/send");
  assert.equal(send.searchParams.get("otpLength"), "6");
  assert.equal(send.searchParams.get("flowType"), "SMS");
  assert.equal(send.searchParams.get("countryCode"), "91");
  assert.equal(send.searchParams.get("mobileNumber"), PHONE);
});

test("expiry is the vendor's timeout, capped at 300, 60 when missing", async () => {
  for (const [data, want] of [
    [{ timeout: "120" }, 120],
    [{ timeout: 900 }, 300],
    [{ timeout: undefined }, 60],
    [{ timeout: "x" }, 60],
  ] as const) {
    const { p } = setup(route({ send: () => sendOk(data) }));
    const r = await p.send(PHONE);
    assert.equal(r.ok && r.expiresInS, want);
  }
});

test("the token is fetched once and reused for send and verify", async () => {
  const { p, tokens } = setup(route({}));
  await p.send(PHONE);
  await p.send(PHONE);
  assert.equal(await p.verify("4567", "123456"), "ok");
  assert.equal(tokens().length, 1);
});

test("two calls at once fetch the token once", async () => {
  const { p, tokens } = setup(route({}));
  await Promise.all([p.send(PHONE), p.send(PHONE)]);
  assert.equal(tokens().length, 1);
});

test("the token is fetched again after 23 hours", async () => {
  const { p, tokens, advance } = setup(route({}));
  await p.send(PHONE);
  advance(22 * 3_600_000);
  await p.send(PHONE);
  assert.equal(tokens().length, 1);
  advance(1 * 3_600_000);
  await p.send(PHONE);
  assert.equal(tokens().length, 2);
});

test("a 401 refreshes the token and retries once", async () => {
  let sends = 0;
  let tokens = 0;
  const { p, calls } = setup((url) => {
    if (url.includes("/token")) return tokenOk(`tok-${++tokens}`);
    return ++sends === 1 ? new Response("", { status: 401 }) : sendOk();
  });
  assert.equal((await p.send(PHONE)).ok, true);
  assert.equal(tokens, 2);
  assert.equal(calls.at(-1)?.auth, "tok-2");
});

test("a second 401 is a failure, with no third try", async () => {
  const { p, calls } = setup((url) =>
    url.includes("/token") ? tokenOk() : new Response("", { status: 401 }),
  );
  assert.deepEqual(await p.send(PHONE), { ok: false, reason: "failed" });
  assert.equal(calls.filter((c) => c.url.includes("/send")).length, 2);
  assert.equal(await p.verify("1", "123456"), "failed");
});

test("the token is read from token, authToken, data.token or data.authToken", async () => {
  for (const body of [
    { token: "t" },
    { authToken: "t" },
    { data: { token: "t" } },
    { data: { authToken: "t" } },
  ]) {
    const { p, calls } = setup(route({ token: () => json(body) }));
    assert.equal((await p.send(PHONE)).ok, true);
    assert.equal(calls[1]?.auth, "t");
  }
  const none = setup(route({ token: () => json({ authToken: null }) }));
  assert.deepEqual(await none.p.send(PHONE), { ok: false, reason: "failed" });
});

test("a token call that fails fails the send and the verify", async () => {
  const { p } = setup(
    route({ token: () => json({ status: 400, error: "customerId is invalid" }, 400) }),
  );
  assert.deepEqual(await p.send(PHONE), { ok: false, reason: "failed" });
  assert.equal(await p.verify("1", "123456"), "failed");
});

const body =
  (code: number, http = 200) =>
  () =>
    json({ responseCode: code, message: "x" }, http);

test("send maps each vendor code, in the body or as an HTTP status", async () => {
  const cases: [() => Response, string][] = [
    [body(506), "wait"],
    [body(506, 400), "wait"],
    [body(800), "limited"],
    [body(800, 429), "limited"],
    [body(508), "failed"],
    [body(805), "failed"],
    [body(501), "failed"],
    [body(505), "failed"],
    [body(500, 500), "failed"],
    [body(503, 503), "failed"],
    [() => new Response("", { status: 502 }), "failed"],
    [() => new Response("<html>oops</html>", { status: 200 }), "failed"],
    [() => new Response("", { status: 200 }), "failed"],
    [() => json({ responseCode: 200, data: { timeout: "60" } }), "failed"],
    [() => json({ responseCode: 200, data: { verificationId: "", timeout: "60" } }), "failed"],
    [() => json({ responseCode: 200, data: { verificationId: 1, responseCode: "506" } }), "wait"],
  ];
  for (const [send, reason] of cases) {
    const { p } = setup(route({ send }));
    assert.deepEqual(await p.send(PHONE), { ok: false, reason });
  }
});

test("verify maps each vendor code", async () => {
  const cases: [() => Response, string][] = [
    [done, "ok"],
    [body(702), "wrong"],
    [body(702, 400), "wrong"],
    [body(705), "expired"],
    [body(703), "expired"],
    [body(505), "failed"],
    [body(500, 500), "failed"],
    [body(508), "failed"],
    [() => new Response("", { status: 401 }), "failed"],
    [() => new Response("not json"), "failed"],
    [() => json({ responseCode: 200, data: { verificationStatus: "PENDING" } }), "failed"],
    [() => json({ responseCode: 200, data: {} }), "failed"],
    [() => json({ responseCode: 200, data: { responseCode: "702" } }), "wrong"],
  ];
  for (const [verify, want] of cases) {
    const { p } = setup(route({ verify }));
    assert.equal(await p.verify("4567", "123456"), want);
  }
});

test("verify sends the ref and code to the validate call, and never calls for a malformed code", async () => {
  const { p, calls } = setup(route({}));
  assert.equal(await p.verify("4567", "12"), "wrong");
  assert.equal(await p.verify("4567", "abcdef"), "wrong");
  assert.equal(calls.length, 0);
  await p.verify("4567", "654321");
  const u = new URL(calls.at(-1)?.url ?? "");
  assert.equal(u.pathname, "/verification/v3/validateOtp");
  assert.equal(u.searchParams.get("verificationId"), "4567");
  assert.equal(u.searchParams.get("code"), "654321");
  assert.equal(calls.at(-1)?.method, "GET");
});

test("a bad phone number is never sent", async () => {
  const { p, calls } = setup(route({}));
  assert.deepEqual(await p.send("12345"), { ok: false, reason: "failed" });
  assert.deepEqual(await p.send("98765432100"), { ok: false, reason: "failed" });
  assert.equal(calls.length, 0);
});

test("a network failure and a timeout are a failure, never a throw", async () => {
  const boom = createMessageCentral({
    env: ENV,
    now: () => new Date(),
    fetch: (async () => {
      throw new TypeError("connect failed for https://cpaas.messagecentral.com/x?code=123456");
    }) as typeof fetch,
  });
  assert.deepEqual(await boom.send(PHONE), { ok: false, reason: "failed" });
  assert.equal(await boom.verify("1", "123456"), "failed");
  // A fetch that waits for the abort signal: the call's own timeout ends it.
  const slow = createMessageCentral(
    {
      env: ENV,
      now: () => new Date(),
      fetch: ((_u: string, init?: RequestInit) =>
        new Promise((_res, rej) => {
          init?.signal?.addEventListener("abort", () => rej(init.signal?.reason));
        })) as typeof fetch,
    },
    { timeoutMs: 20 },
  );
  assert.deepEqual(await slow.send(PHONE), { ok: false, reason: "failed" });
});

test("the code, the phone, the token and the URLs are never logged", async () => {
  const seen: string[] = [];
  const spies = (["log", "info", "warn", "error", "debug"] as const).map((k) => {
    const orig = console[k];
    console[k] = (...a: unknown[]) => void seen.push(a.map(String).join(" "));
    return () => {
      console[k] = orig;
    };
  });
  try {
    for (const send of [sendOk, body(800), body(500, 500), () => new Response("nope")]) {
      const { p } = setup(route({ send, verify: send }));
      await p.send(PHONE);
      await p.verify("4567", "123456");
    }
  } finally {
    for (const undo of spies) undo();
  }
  assert.deepEqual(seen, []);
});

test("otpProviderOf: null in demo mode, the injected one or a built one in a real mode", () => {
  const f = (async () => new Response("")) as typeof fetch;
  const now = () => new Date();
  assert.equal(otpProviderOf({ env: {}, fetch: f, now }), null);
  const fake = {
    name: "x",
    send: async () => ({ ok: false as const, reason: "failed" as const }),
    verify: async () => "failed" as const,
  };
  assert.equal(
    otpProviderOf({ env: { OTP_PROVIDER: "messagecentral" }, fetch: f, now, otp: fake }),
    fake,
  );
  assert.equal(otpProviderOf({ env: { OTP_PROVIDER: "demo" }, fetch: f, now, otp: fake }), null);
  const deps = { env: { OTP_PROVIDER: "messagecentral", ...ENV }, fetch: f, now };
  const a = otpProviderOf(deps);
  assert.equal(a?.name, "messagecentral");
  assert.equal(otpProviderOf(deps), a);
});
