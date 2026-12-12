// The helper every HTTP test uses: a whole app over its own in-process Postgres, a clock the test controls
// and a fake fetch, so no test opens a port, needs a key or shares a database (plan decision 20).
import { randomUUID } from "node:crypto";
import type { SayResponse } from "@kaamkosh/shared/types";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.ts";
import { clearAll, connectTest, type Db } from "./db.ts";
import type { OtpProvider } from "./otp/provider.ts";
import { seedIfEmpty } from "./seed.ts";
import type { Audio } from "./stt.ts";

export const IST_NOON = "2026-11-28T06:30:00.000Z"; // 12:00 India time
export const IST_2359 = "2026-11-28T18:29:00.000Z"; // 23:59 India time, 28 Nov
export const IST_0001 = "2026-11-28T18:31:00.000Z"; // 00:01 India time, 29 Nov

export type Kit = {
  app: FastifyInstance;
  db: Db;
  clock: { set(iso: string): void; advance(ms: number): void; get(): string };
  calls: { url: string; init: RequestInit | undefined }[];
  respond(fn: (url: string) => Response | Promise<Response>): void;
  login(mobile: string, otp: string): Promise<string>;
  say(token: string, fields: Record<string, string>): Promise<SayResponse>;
  sayRaw(
    token: string | null,
    fields: Record<string, string>,
    audio?: Audio,
  ): Promise<{ status: number; body: unknown }>;
};

// One database per test file (node:test runs each file in its own process), emptied before each kit.
let shared: Promise<Db> | undefined;
export function testDb(): Promise<Db> {
  shared ??= connectTest();
  return shared;
}
export async function closeTestDb(): Promise<void> {
  if (shared) await (await shared).close();
  shared = undefined;
}

function multipart(fields: Record<string, string>, audio?: Audio): { body: Buffer; type: string } {
  const boundary = `----kk${randomUUID()}`;
  const parts: Buffer[] = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      ),
    );
  }
  if (audio) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="${audio.name}"\r\nContent-Type: ${audio.type}\r\n\r\n`,
      ),
      Buffer.from(audio.bytes),
      Buffer.from("\r\n"),
    );
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  return { body: Buffer.concat(parts), type: `multipart/form-data; boundary=${boundary}` };
}

export async function makeKit(
  opts: {
    at?: string;
    env?: Record<string, string>;
    seed?: boolean | "all";
    otp?: OtpProvider;
  } = {},
): Promise<Kit> {
  const db = await testDb();
  await clearAll(db);
  let current = new Date(opts.at ?? IST_NOON);
  const now = () => new Date(current);
  if (opts.seed !== false) await seedIfEmpty(db, now(), opts.seed === "all" ? 5 : 1);

  const calls: Kit["calls"] = [];
  let answer: (url: string) => Response | Promise<Response> = () =>
    new Response("no fake response set", { status: 500 });
  const fakeFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    return answer(url);
  }) as typeof fetch;

  // A copy per kit: what a kit switches off (switches.ts) is keyed by its env object, so kits must not share one.
  const app = buildApp({
    db,
    now,
    env: { SIGNUP_OTP_IN_REPLY: "true", ...opts.env },
    fetch: fakeFetch,
    ...(opts.otp ? { otp: opts.otp } : {}),
  });
  await app.ready();

  const sayRaw: Kit["sayRaw"] = async (token, fields, audio) => {
    const { body, type } = multipart(
      { client_id: randomUUID(), screen: "jobs", source: "typed", ...fields },
      audio,
    );
    const res = await app.inject({
      method: "POST",
      url: "/api/say",
      headers: { "content-type": type, ...(token ? { authorization: `Bearer ${token}` } : {}) },
      payload: body,
    });
    return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
  };

  return {
    app,
    db,
    clock: {
      get: () => current.toISOString(),
      set: (iso) => {
        current = new Date(iso);
      },
      advance: (ms) => {
        current = new Date(current.getTime() + ms);
      },
    },
    calls,
    respond: (fn) => {
      answer = fn;
    },
    async login(mobile, otp) {
      const res = await app.inject({ method: "POST", url: "/api/login", payload: { mobile, otp } });
      if (res.statusCode !== 200)
        throw new Error(`login ${mobile} answered ${res.statusCode}: ${res.body}`);
      return (JSON.parse(res.body) as { token: string }).token;
    },
    async say(token, fields) {
      const r = await sayRaw(token, fields);
      if (r.status !== 200) throw new Error(`say answered ${r.status}: ${JSON.stringify(r.body)}`);
      return r.body as SayResponse;
    },
    sayRaw,
  };
}
