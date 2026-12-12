import assert from "node:assert/strict";
import { test } from "node:test";
import {
  envVarsFlag,
  isLiveDatabase,
  main,
  makeCtx,
  newTag,
  secretsFlag,
  settings,
} from "./deploy.mjs";

const KEY = "sk-very-secret-value-123";
function run({ env, file = { GCP_PROJECT: "demo-proj" }, args }) {
  const lines = [];
  const ctx = makeCtx({
    s: settings(file),
    env,
    dry: true,
    log: (m) => lines.push(m),
    docker: "docker",
  });
  return main(args, ctx).then((code) => ({ code, out: lines.join("\n") }));
}

test("settings: Mumbai, one instance's defaults, Groq then Gemini, the proxy trusted", () => {
  const s = settings({ GCP_PROJECT: "p" });
  assert.equal(s.region, "asia-south1");
  assert.equal(s.app.TRUST_PROXY, "true");
  assert.equal(s.app.LLM_ORDER, "groq,gemini");
  assert.equal(s.app.SHOW_OTP, "true"); // the demo link shows the code; production hides it when unset
});

test("settings: the daily ceilings are passed through only when set in deploy.env", () => {
  const keys = [
    "TTS_DAILY_CEILING",
    "TTS_PER_USER_DAY",
    "SPEECH_DAILY_CEILING",
    "MODEL_DAILY_CEILING",
  ];
  const none = settings({ GCP_PROJECT: "p" }).app;
  for (const k of keys) assert.equal(k in none, false, k);
  const set = settings({
    GCP_PROJECT: "p",
    TTS_DAILY_CEILING: "3000",
    TTS_PER_USER_DAY: "150",
    SPEECH_DAILY_CEILING: "2500",
    MODEL_DAILY_CEILING: "5000",
  }).app;
  assert.equal(set.TTS_DAILY_CEILING, "3000");
  assert.equal(set.TTS_PER_USER_DAY, "150");
  assert.equal(set.SPEECH_DAILY_CEILING, "2500");
  assert.equal(set.MODEL_DAILY_CEILING, "5000");
  assert.equal(set.LOGIN_LIMITS, "off"); // demo-only default, kept on purpose
});

test("flags: a comma inside a value survives, and secrets map to latest versions", () => {
  assert.deepEqual(envVarsFlag({ TRUST_PROXY: "true", LLM_ORDER: "groq,gemini" }), [
    "--set-env-vars=^@^TRUST_PROXY=true@LLM_ORDER=groq,gemini",
  ]);
  assert.deepEqual(secretsFlag([{ name: "DATABASE_URL" }, { name: "SARVAM_API_KEY" }]), [
    "--set-secrets=DATABASE_URL=kaamkosh-database-url:latest,SARVAM_API_KEY=kaamkosh-sarvam-api-key:latest",
  ]);
});

test("isLiveDatabase refuses this machine and the compose host", () => {
  assert.equal(isLiveDatabase("postgres://u:p@db.example.com:5432/x"), true);
  assert.equal(isLiveDatabase("postgres://u:p@localhost:5442/x"), false);
  assert.equal(isLiveDatabase("postgres://u:p@db:5432/x"), false);
  assert.equal(isLiveDatabase("not a url"), false);
});

test("newTag differs for each minute", () => {
  assert.notEqual(newTag("abc", new Date(0)), newTag("abc", new Date(120_000)));
});

test("dry run of 'all': prints the commands, never a secret value", async () => {
  const { code, out } = await run({
    env: { SUPABASE_DATABASE_URL: "postgres://u:pw@db.example.com:5432/x", LLM_API_KEY: KEY },
    args: ["secrets", "--dry-run"],
  });
  assert.equal(code, 0);
  assert.match(out, /would store DATABASE_URL/);
  assert.ok(!out.includes(KEY) && !out.includes("pw@"));
  const svc = await run({ env: {}, args: ["service", "--dry-run"] });
  assert.match(svc.out, /would run: gcloud run deploy kaamkosh/);
  assert.match(svc.out, /--min-instances=1/);
  assert.match(svc.out, /--max-instances=1/);
  assert.match(svc.out, /--no-cpu-throttling/);
});

test("no project, a delete without --yes, and a local database address each stop", async () => {
  await assert.rejects(run({ env: {}, file: {}, args: ["service", "--dry-run"] }), /GCP_PROJECT/);
  const ctx = makeCtx({ s: settings({ GCP_PROJECT: "p" }), env: {}, dry: false, log() {} });
  await assert.rejects(main(["delete"], ctx), /--yes/);
  await assert.rejects(
    run({
      env: { SUPABASE_DATABASE_URL: "postgres://u:p@localhost:5442/x" },
      args: ["secrets", "--dry-run"],
    }),
    /not a live database/,
  );
});
