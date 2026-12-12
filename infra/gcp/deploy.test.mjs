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

const GOLDEN_SERVICE =
  "would run: gcloud run deploy kaamkosh '--image=asia-south1-docker.pkg.dev/demo-proj/kaamkosh/app:<TAG>' --region=asia-south1 --allow-unauthenticated --port=8080 --min-instances=1 --max-instances=1 --no-cpu-throttling --memory=512Mi --timeout=60 --set-env-vars=^@^TRUST_PROXY=true@LLM_ORDER=groq,gemini@STT_PROVIDER_ORDER=sarvam,elevenlabs@TTS_PROVIDER_ORDER=elevenlabs,sarvam@SHOW_OTP=true@LOGIN_LIMITS=off --set-secrets=DATABASE_URL=kaamkosh-database-url:latest,SARVAM_API_KEY=kaamkosh-sarvam-api-key:latest,LLM_API_KEY=kaamkosh-llm-api-key:latest,GEMINI_API_KEY=kaamkosh-gemini-api-key:latest,ELEVENLABS_API_KEY=kaamkosh-elevenlabs-api-key:latest --project=demo-proj";

test("otp: with OTP_PROVIDER unset the service command is exactly what it was", async () => {
  const { out } = await run({ env: {}, args: ["service", "--dry-run"] });
  assert.equal(out.split("\n")[0], GOLDEN_SERVICE);
  const demo = await run({
    env: {},
    file: { GCP_PROJECT: "demo-proj", OTP_PROVIDER: "demo" },
    args: ["service", "--dry-run"],
  });
  assert.equal(demo.out.split("\n")[0].replace("OTP_PROVIDER=demo@", ""), GOLDEN_SERVICE);
});

test("otp: the provider and the four limits are passed through only when set", () => {
  const keys = [
    "OTP_PROVIDER",
    "OTP_DAILY_CAP",
    "OTP_PER_PHONE_10MIN",
    "OTP_PER_PHONE_DAY",
    "OTP_PER_IP_HOUR",
  ];
  const none = settings({ GCP_PROJECT: "p" }).app;
  for (const k of keys) assert.equal(k in none, false, k);
  const set = settings({
    GCP_PROJECT: "p",
    OTP_PROVIDER: "messagecentral",
    OTP_DAILY_CAP: "50",
    OTP_PER_PHONE_10MIN: "2",
    OTP_PER_PHONE_DAY: "6",
    OTP_PER_IP_HOUR: "20",
  }).app;
  assert.equal(set.OTP_PROVIDER, "messagecentral");
  assert.equal(set.OTP_DAILY_CAP, "50");
  assert.equal(set.OTP_PER_PHONE_10MIN, "2");
  assert.equal(set.OTP_PER_PHONE_DAY, "6");
  assert.equal(set.OTP_PER_IP_HOUR, "20");
});

test("otp: a real provider does not send SHOW_OTP, and LOGIN_LIMITS stays as it is", () => {
  const real = settings({ GCP_PROJECT: "p", OTP_PROVIDER: "messagecentral" }).app;
  assert.equal("SHOW_OTP" in real, false);
  assert.equal(real.LOGIN_LIMITS, "off");
  // even a SHOW_OTP set by hand in deploy.env is not sent
  const forced = settings({ GCP_PROJECT: "p", OTP_PROVIDER: "messagecentral", SHOW_OTP: "true" });
  assert.equal("SHOW_OTP" in forced.app, false);
  assert.equal(settings({ GCP_PROJECT: "p", OTP_PROVIDER: "demo" }).app.SHOW_OTP, "true");
});

test("otp: messagecentral mounts both secrets; unset mounts neither", async () => {
  const real = await run({
    env: {},
    file: { GCP_PROJECT: "demo-proj", OTP_PROVIDER: "messagecentral" },
    args: ["service", "--dry-run"],
  });
  assert.match(real.out, /MESSAGECENTRAL_CUSTOMER_ID=kaamkosh-messagecentral-customer-id:latest/);
  assert.match(real.out, /MESSAGECENTRAL_KEY=kaamkosh-messagecentral-key:latest/);
  assert.doesNotMatch(real.out, /SHOW_OTP/);
  const none = await run({ env: {}, args: ["service", "--dry-run"] });
  assert.doesNotMatch(none.out, /MESSAGECENTRAL/);
});

const failsNaming = (out) =>
  out.split("\n").filter((l) => /FAIL/.test(l) && /MESSAGECENTRAL/.test(l));

test("otp: check names a missing credential (never a value) only for messagecentral", async () => {
  const file = { GCP_PROJECT: "demo-proj", OTP_PROVIDER: "messagecentral" };
  const both = await run({ env: {}, file, args: ["check", "--dry-run"] });
  assert.match(both.out, /FAIL {2}\.env has no MESSAGECENTRAL_CUSTOMER_ID and MESSAGECENTRAL_KEY/);
  assert.equal(failsNaming(both.out).length, 1);
  const present = await run({
    env: { MESSAGECENTRAL_CUSTOMER_ID: "C-1", MESSAGECENTRAL_KEY: KEY },
    file,
    args: ["check", "--dry-run"],
  });
  assert.equal(failsNaming(present.out).length, 0);
  const one = await run({
    env: { MESSAGECENTRAL_CUSTOMER_ID: KEY },
    file,
    args: ["check", "--dry-run"],
  });
  assert.match(one.out, /FAIL {2}\.env has no MESSAGECENTRAL_KEY: /);
  assert.doesNotMatch(one.out, /has no MESSAGECENTRAL_CUSTOMER_ID/);
  assert.ok(!one.out.includes(KEY));
  const off = await run({ env: {}, args: ["check", "--dry-run"] });
  assert.doesNotMatch(off.out, /MESSAGECENTRAL/);
  const bad = await run({
    env: {},
    file: { GCP_PROJECT: "demo-proj", OTP_PROVIDER: "sms" },
    args: ["check", "--dry-run"],
  });
  assert.match(bad.out, /OTP_PROVIDER in deploy\.env must be demo, messagecentral or twilio/);
  assert.equal(bad.code, 1);
});

test("otp: the secrets command stores the two credentials only for messagecentral", async () => {
  const env = { SUPABASE_DATABASE_URL: "postgres://u:pw@db.example.com:5432/x" };
  const real = await run({
    env: { ...env, MESSAGECENTRAL_CUSTOMER_ID: "C-1", MESSAGECENTRAL_KEY: KEY },
    file: { GCP_PROJECT: "demo-proj", OTP_PROVIDER: "messagecentral" },
    args: ["secrets", "--dry-run"],
  });
  assert.match(real.out, /would store MESSAGECENTRAL_KEY/);
  assert.ok(!real.out.includes(KEY));
  const off = await run({ env, args: ["secrets", "--dry-run"] });
  assert.doesNotMatch(off.out, /MESSAGECENTRAL/);
});

test("otp: twilio mounts its two secrets, sends its sender settings, and never SHOW_OTP", async () => {
  const file = {
    GCP_PROJECT: "demo-proj",
    OTP_PROVIDER: "twilio",
    TWILIO_FROM: "+15005550006",
    SHOW_OTP: "true",
  };
  const real = await run({ env: {}, file, args: ["service", "--dry-run"] });
  assert.match(real.out, /TWILIO_ACCOUNT_SID=kaamkosh-twilio-account-sid:latest/);
  assert.match(real.out, /TWILIO_AUTH_TOKEN=kaamkosh-twilio-auth-token:latest/);
  assert.match(real.out, /TWILIO_FROM=\+15005550006/);
  assert.doesNotMatch(real.out, /SHOW_OTP|TWILIO_MESSAGING_SERVICE_SID|MESSAGECENTRAL/);
  const none = await run({ env: {}, args: ["service", "--dry-run"] });
  assert.doesNotMatch(none.out, /TWILIO/);
});

test("otp: check names what twilio lacks, never a value", async () => {
  const file = { GCP_PROJECT: "demo-proj", OTP_PROVIDER: "twilio" };
  const none = await run({ env: {}, file, args: ["check", "--dry-run"] });
  assert.match(none.out, /FAIL {2}\.env has no TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN/);
  assert.match(none.out, /FAIL {2}deploy\.env has no TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID/);
  const ok = await run({
    env: { TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: KEY },
    file: { ...file, TWILIO_MESSAGING_SERVICE_SID: "MG1" },
    args: ["check", "--dry-run"],
  });
  assert.doesNotMatch(ok.out, /FAIL {2}(\.env has no TWILIO|deploy\.env has no TWILIO)/);
  assert.ok(!ok.out.includes(KEY));
});
