import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import type { LoginResponse } from "@kaamkosh/shared/types";
import { closeTestDb, type Kit, makeKit } from "../testkit.ts";

after(closeTestDb);

const post = (kit: Kit, url: string, payload: unknown, remoteAddress = "10.0.0.9") =>
  kit.app.inject({ method: "POST", url, payload: payload as never, remoteAddress });

async function tokenOf(kit: Kit, mobile: string, otp: string): Promise<string> {
  const res = await post(kit, "/api/login", { mobile, otp });
  assert.equal(res.statusCode, 200);
  return (JSON.parse(res.body) as LoginResponse).token;
}

test("LOGIN_LIMITS=off: wrong logins and sign-ups from one address are never refused", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  for (let i = 0; i < 12; i++) {
    assert.equal(
      (await post(kit, "/api/login", { mobile: "9000000001", otp: "0000" })).statusCode,
      401,
    );
  }
  assert.equal(
    (await post(kit, "/api/login", { mobile: "9000000001", otp: "1111" })).statusCode,
    200,
  );
  for (let i = 0; i < 12; i++) {
    const res = await post(kit, "/api/signup", { name: "Test", mobile: `98765432${10 + i}` });
    assert.notEqual(res.statusCode, 429, `sign-up ${i + 1}`);
  }
});

test("without LOGIN_LIMITS=off the login limit still holds", async () => {
  const kit = await makeKit();
  const codes = [];
  for (let i = 0; i < 6; i++)
    codes.push((await post(kit, "/api/login", { mobile: "9000000001", otp: "0000" })).statusCode);
  assert.equal(codes.at(-1), 429);
});

test("the API answers 429 after 600 calls a minute from one address; login stays open", async () => {
  const kit = await makeKit({ env: { LOGIN_LIMITS: "off" } });
  const me = () => kit.app.inject({ method: "GET", url: "/api/me", remoteAddress: "10.0.0.7" });
  for (let i = 0; i < 600; i++) assert.equal((await me()).statusCode, 401);
  const refused = await me();
  assert.equal(refused.statusCode, 429);
  assert.ok(Number(refused.headers["retry-after"]) > 0);
  const health = await kit.app.inject({
    method: "GET",
    url: "/api/health",
    remoteAddress: "10.0.0.7",
  });
  assert.equal(health.statusCode, 200);
  const login = await post(kit, "/api/login", { mobile: "9000000001", otp: "1111" }, "10.0.0.7");
  assert.equal(login.statusCode, 200);
  const other = await kit.app.inject({ method: "GET", url: "/api/me", remoteAddress: "10.0.0.8" });
  assert.equal(other.statusCode, 401, "another address has its own count");
});

test("Ask takes 20 questions a user a minute, then answers 429", async () => {
  const kit = await makeKit();
  const token = await tokenOf(kit, "9000000002", "2222");
  const ask = () =>
    kit.app.inject({
      method: "POST",
      url: "/api/ask",
      headers: { authorization: `Bearer ${token}` },
      payload: { client_id: randomUUID(), text: "aaj kitna kamaya" },
    });
  for (let i = 0; i < 20; i++) assert.equal((await ask()).statusCode, 200, `question ${i + 1}`);
  assert.equal((await ask()).statusCode, 429);
});
