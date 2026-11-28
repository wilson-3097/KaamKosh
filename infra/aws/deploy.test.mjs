import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  check,
  containerJson,
  image,
  isLiveDatabase,
  main,
  makeCtx,
  newTag,
  parseEnv,
  remove,
  restart,
  roles,
  SECRETS,
  secrets,
  secretsPolicy,
  service,
  settings,
} from "./deploy.mjs";

const SECRET_VALUES = {
  SUPABASE_DATABASE_URL:
    "postgresql://postgres.abc:pw%23x@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
  SARVAM_API_KEY: "sarvam-secret-value",
  LLM_API_KEY: "groq-secret-value",
  GEMINI_API_KEY: "gemini-secret-value",
};
const ok = (stdout = "") => ({ status: 0, stdout, stderr: "" });
const fail = (stderr, status = 254) => ({ status, stdout: "", stderr });

/** A `run` that records each command and answers from the first rule whose pattern matches the command line. */
function rig(rules = []) {
  const calls = [];
  const lines = [];
  const run = (cmd, args, opts = {}) => {
    calls.push({ cmd, args, opts });
    const line = [cmd, ...args].join(" ");
    for (const [re, answer] of rules)
      if (re.test(line)) return typeof answer === "function" ? answer(args, opts) : answer;
    return ok();
  };
  const ctx = (extra = {}) =>
    makeCtx({
      s: settings({}, {}),
      env: SECRET_VALUES,
      run,
      log: (m) => lines.push(m),
      sleep: async () => {},
      docker: "docker",
      ...extra,
    });
  return { run, calls, lines, ctx };
}
const ACCOUNT = [/sts get-caller-identity/, ok("123456789012\n")];
const flat = (calls) => calls.map((c) => [c.cmd, ...c.args].join(" "));
const arg = (args, name) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};

test("an env file is read as Node reads it: export, quotes, comments, # ends an unquoted value", () => {
  const env = parseEnv(
    [
      "# a comment",
      "A=plain",
      "export B=with-export",
      'C="quoted # not a comment"',
      "D='single'",
      "E=cut # here",
      "F=",
      "G=a=b=c",
      "  H = spaced  ",
      "not a pair",
      "I=crlf\r",
    ].join("\n"),
  );
  assert.deepEqual(env, {
    A: "plain",
    B: "with-export",
    C: "quoted # not a comment",
    D: "single",
    E: "cut",
    F: "",
    G: "a=b=c",
    H: "spaced",
    I: "crlf",
  });
});

test("the settings: Mumbai, one small task, Groq and Gemini, one proxy hop; deploy.env changes them, the shell only the region", () => {
  const d = settings({}, {});
  assert.deepEqual(
    [d.region, d.cluster, d.service, d.repo, d.cpu, d.memory],
    ["ap-south-1", "default", "kaamkosh", "kaamkosh", "512", "1024"],
  );
  assert.deepEqual(d.app, { TRUST_PROXY: "true", LLM_ORDER: "groq,gemini" });
  const set = settings(
    {
      CPU: "1024",
      LIVE_URL: "https://x.ecs.ap-south-1.on.aws",
      LLM_ORDER: "",
      TRUST_PROXY: "",
      LLM_MODEL: "m",
    },
    {
      AWS_REGION: "ap-southeast-1",
      LIVE_URL: "https://from-the-shell",
      LLM_MODEL: "from-the-shell",
    },
  );
  assert.equal(set.region, "ap-southeast-1");
  assert.equal(set.cpu, "1024");
  assert.deepEqual(set.app, {
    TRUST_PROXY: "true",
    LLM_ORDER: "groq,gemini",
    LLM_MODEL: "m",
    LIVE_URL: "https://x.ecs.ap-south-1.on.aws",
  });
});

test("the container: port, plain settings and a secret per ARN given (no ANTHROPIC key is ever a secret)", () => {
  const c = containerJson(
    "img:1",
    { DATABASE_URL: "arn:db", GEMINI_API_KEY: "arn:g" },
    { TRUST_PROXY: "true" },
  );
  assert.deepEqual(c, {
    image: "img:1",
    containerPort: 8080,
    environment: [{ name: "TRUST_PROXY", value: "true" }],
    secrets: [
      { name: "DATABASE_URL", valueFrom: "arn:db" },
      { name: "GEMINI_API_KEY", valueFrom: "arn:g" },
    ],
  });
  assert.ok(SECRETS.every((s) => !/ANTHROPIC/.test(s.name + s.from)));
});

test("a live database address has a real host: a local one, the compose db or a wrong kind is refused", () => {
  assert.equal(isLiveDatabase(SECRET_VALUES.SUPABASE_DATABASE_URL), true);
  assert.equal(
    isLiveDatabase("postgres://u:my-db:x@host.example.com:5432/postgres"),
    true,
    "db: inside a password",
  );
  for (const bad of [
    "postgres://kaamkosh:kaamkosh@localhost:5442/kaamkosh",
    "postgres://kaamkosh:kaamkosh@127.0.0.1:5442/kaamkosh",
    "postgres://kaamkosh:kaamkosh@db:5432/kaamkosh",
    "postgres://[::1]/x",
    "mysql://u:p@host/x",
    "not a url",
    "",
  ])
    assert.equal(isLiveDatabase(bad), false, bad);
});

test("secrets: each value goes through a private file, new ones are created, old ones get a new version, empty optional keys are skipped", () => {
  const seen = {};
  const { calls, lines, ctx } = rig([
    [
      /describe-secret --secret-id kaamkosh\/(SARVAM_API_KEY)/,
      ok("arn"), // this one exists already
    ],
    [
      /describe-secret/,
      fail(
        "An error occurred (ResourceNotFoundException) when calling the DescribeSecret operation",
      ),
    ],
    [
      /create-secret|put-secret-value/,
      (args) => {
        const file = arg(args, "--secret-string").replace("file://", "");
        seen[arg(args, "--name") ?? arg(args, "--secret-id")] = {
          file,
          text: readFileSync(file, "utf8"),
        };
        return ok();
      },
    ],
  ]);
  secrets(ctx({ env: { ...SECRET_VALUES, LLM_API_KEY: "" } }));
  const verbs = flat(calls)
    .filter((l) => /create-secret|put-secret-value/.test(l))
    .map((l) => l.split(" ")[2]);
  assert.deepEqual(verbs, ["create-secret", "put-secret-value", "create-secret"]);
  assert.deepEqual(Object.keys(seen), [
    "kaamkosh/DATABASE_URL",
    "kaamkosh/SARVAM_API_KEY",
    "kaamkosh/GEMINI_API_KEY",
  ]);
  assert.equal(
    seen["kaamkosh/DATABASE_URL"].text,
    SECRET_VALUES.SUPABASE_DATABASE_URL,
    "no newline added",
  );
  assert.equal(seen["kaamkosh/GEMINI_API_KEY"].text, SECRET_VALUES.GEMINI_API_KEY);
  for (const { file } of Object.values(seen))
    assert.equal(existsSync(file), false, "the file is removed");
  const everything = JSON.stringify([calls.map((c) => c.args), lines]);
  for (const v of Object.values(SECRET_VALUES))
    assert.equal(everything.includes(v), false, "a value leaked");
  assert.ok(lines.some((l) => /LLM_API_KEY: .env has no LLM_API_KEY/.test(l)));
  assert.ok(lines.some((l) => /DATABASE_URL stored \(\d+ characters\)/.test(l)));
});

test("secrets: a missing live database address, a local one, and a failing store all stop, and the error never holds the value", () => {
  assert.throws(
    () => secrets(rig().ctx({ env: { ...SECRET_VALUES, SUPABASE_DATABASE_URL: "" } })),
    /no SUPABASE_DATABASE_URL/,
  );
  assert.throws(
    () =>
      secrets(
        rig().ctx({
          env: { ...SECRET_VALUES, SUPABASE_DATABASE_URL: "postgres://a:b@localhost:5442/x" },
        }),
      ),
    /not a live database/,
  );
  const { ctx } = rig([
    [/describe-secret/, fail("An error occurred (ResourceNotFoundException)")],
    [/create-secret/, fail(`bad value ${SECRET_VALUES.SUPABASE_DATABASE_URL} given`, 1)],
  ]);
  assert.throws(
    () => secrets(ctx()),
    (e) => /storing DATABASE_URL failed/.test(e.message) && !e.message.includes("pw%23x"),
  );
  const denied = rig([[/describe-secret/, fail("An error occurred (AccessDeniedException)")]]);
  assert.throws(() => secrets(denied.ctx()), /looking for secret kaamkosh\/DATABASE_URL failed/);
});

test("secrets in a dry run: nothing is called, and only the lengths are shown", () => {
  const { calls, lines, ctx } = rig();
  secrets(ctx({ dry: true }));
  assert.equal(calls.length, 0);
  assert.ok(lines.some((l) => l.startsWith("would store DATABASE_URL (")));
  for (const v of Object.values(SECRET_VALUES)) assert.equal(lines.join("\n").includes(v), false);
});

test("roles: an existing role is kept, a missing one is made; both get their managed policy; the execution role may read the secrets", async () => {
  const { calls, ctx } = rig([
    ACCOUNT,
    [/get-role --role-name kaamkosh-ecs-execution/, ok("arn")],
    [/get-role/, fail("An error occurred (NoSuchEntity) when calling the GetRole operation")],
  ]);
  await roles(ctx());
  const lines = flat(calls);
  assert.equal(lines.filter((l) => l.includes("create-role")).length, 1);
  const created = calls.find((c) => c.args.includes("create-role"));
  assert.equal(arg(created.args, "--role-name"), "kaamkosh-ecs-infrastructure");
  assert.deepEqual(
    JSON.parse(arg(created.args, "--assume-role-policy-document")).Statement[0].Principal,
    {
      Service: "ecs.amazonaws.com",
    },
  );
  const attached = calls
    .filter((c) => c.args.includes("attach-role-policy"))
    .map((c) => arg(c.args, "--policy-arn"));
  assert.deepEqual(attached, [
    "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy",
    "arn:aws:iam::aws:policy/service-role/AmazonECSInfrastructureRoleforExpressGatewayServices",
  ]);
  const put = calls.find((c) => c.args.includes("put-role-policy"));
  assert.equal(arg(put.args, "--role-name"), "kaamkosh-ecs-execution");
  assert.deepEqual(
    JSON.parse(arg(put.args, "--policy-document")),
    secretsPolicy("ap-south-1", "123456789012"),
  );
  assert.equal(
    secretsPolicy("ap-south-1", "123456789012").Statement[0].Resource,
    "arn:aws:secretsmanager:ap-south-1:123456789012:secret:kaamkosh/*",
  );

  const denied = rig([ACCOUNT, [/get-role/, fail("An error occurred (AccessDenied)")]]);
  await assert.rejects(() => roles(denied.ctx()), /looking for role kaamkosh-ecs-execution failed/);
});

test("image: the repository is made when missing, docker logs in with the password on stdin, builds for linux/amd64 and pushes a tagged image", () => {
  const { calls, lines, ctx } = rig([
    ACCOUNT,
    [/describe-repositories/, fail("An error occurred (RepositoryNotFoundException)")],
    [/get-login-password/, ok("the-ecr-password")],
  ]);
  const ref = image(ctx(), "abc123-20261128120000");
  assert.equal(ref, "123456789012.dkr.ecr.ap-south-1.amazonaws.com/kaamkosh:abc123-20261128120000");
  const l = flat(calls);
  assert.ok(l.some((x) => x.includes("ecr create-repository --repository-name kaamkosh")));
  const login = calls.find((c) => c.cmd === "docker" && c.args[0] === "login");
  assert.equal(login.opts.input, "the-ecr-password");
  assert.deepEqual(login.args, [
    "login",
    "--username",
    "AWS",
    "--password-stdin",
    "123456789012.dkr.ecr.ap-south-1.amazonaws.com",
  ]);
  assert.ok(
    l.some((x) => x === `docker build --platform linux/amd64 -f infra/Dockerfile -t ${ref} .`),
  );
  assert.ok(l.includes(`docker push ${ref}`));
  assert.equal(
    JSON.stringify([l, lines]).includes("the-ecr-password"),
    false,
    "the password stays out of commands and logs",
  );
});

test("a tag is the commit and the minute: no two pushes share one", () => {
  assert.equal(newTag("abc123", new Date("2026-11-28T10:05:09Z")), "abc123-20261128100509");
});

const ARNS = [
  /describe-secret --secret-id kaamkosh\/(\w+) --query ARN/,
  (args) =>
    ok(
      `arn:aws:secretsmanager:ap-south-1:123456789012:secret:${arg(args, "--secret-id")}-AbCdEf\n`,
    ),
];
const IMAGE = "123456789012.dkr.ecr.ap-south-1.amazonaws.com/kaamkosh:t1";

test("service: created when there is none, with the roles, one task, the health path and the secrets by ARN", async () => {
  const { calls, ctx } = rig([ACCOUNT, ARNS, [/describe-services/, ok("None\n")]]);
  await service(ctx(), IMAGE);
  const create = calls.find((c) => c.args.includes("create-express-gateway-service"));
  assert.ok(create, "created");
  assert.equal(
    calls.some((c) => c.args.includes("update-express-gateway-service")),
    false,
  );
  assert.equal(arg(create.args, "--service-name"), "kaamkosh");
  assert.equal(
    arg(create.args, "--execution-role-arn"),
    "arn:aws:iam::123456789012:role/kaamkosh-ecs-execution",
  );
  assert.equal(
    arg(create.args, "--infrastructure-role-arn"),
    "arn:aws:iam::123456789012:role/kaamkosh-ecs-infrastructure",
  );
  assert.deepEqual(
    [
      arg(create.args, "--health-check-path"),
      arg(create.args, "--cpu"),
      arg(create.args, "--memory"),
      arg(create.args, "--cpu-architecture"),
    ],
    ["/api/health", "512", "1024", "X86_64"],
  );
  assert.deepEqual(JSON.parse(arg(create.args, "--scaling-target")), {
    minTaskCount: 1,
    maxTaskCount: 1,
  });
  const container = JSON.parse(arg(create.args, "--primary-container"));
  assert.equal(container.image, IMAGE);
  assert.equal(container.containerPort, 8080);
  assert.deepEqual(container.environment, [
    { name: "TRUST_PROXY", value: "true" },
    { name: "LLM_ORDER", value: "groq,gemini" },
  ]);
  assert.deepEqual(
    container.secrets.map((s) => [s.name, s.valueFrom]),
    SECRETS.map((s) => [
      s.name,
      `arn:aws:secretsmanager:ap-south-1:123456789012:secret:kaamkosh/${s.name}-AbCdEf`,
    ]),
  );
  assert.equal(arg(create.args, "--monitor-resources"), "DEPLOYMENT");
});

test("service: an active one is updated, with the whole container and no role or architecture", async () => {
  const { calls, ctx } = rig([ACCOUNT, ARNS, [/describe-services/, ok("ACTIVE\n")]]);
  await service(ctx(), IMAGE);
  const update = calls.find((c) => c.args.includes("update-express-gateway-service"));
  assert.ok(update);
  assert.equal(
    calls.some((c) => c.args.includes("create-express-gateway-service")),
    false,
  );
  assert.equal(
    arg(update.args, "--service-arn"),
    "arn:aws:ecs:ap-south-1:123456789012:service/default/kaamkosh",
  );
  assert.equal(JSON.parse(arg(update.args, "--primary-container")).secrets.length, 4);
  assert.equal(update.args.includes("--execution-role-arn"), false);
  assert.equal(update.args.includes("--cpu-architecture"), false);
});

test("service: with no image given the newest one in ECR is used, and none at all is an error", async () => {
  const { calls, ctx } = rig([
    ACCOUNT,
    ARNS,
    [/describe-images/, ok("t9\n")],
    [/describe-services/, ok("None")],
  ]);
  await service(ctx());
  const create = calls.find((c) => c.args.includes("create-express-gateway-service"));
  assert.equal(
    JSON.parse(arg(create.args, "--primary-container")).image,
    "123456789012.dkr.ecr.ap-south-1.amazonaws.com/kaamkosh:t9",
  );
  const empty = rig([ACCOUNT, ARNS, [/describe-images/, ok("None\n")]]);
  await assert.rejects(() => service(empty.ctx()), /no image yet/);
});

test("service: a missing database secret stops it; a missing optional one is left out", async () => {
  const noDb = rig([
    ACCOUNT,
    [/describe-secret --secret-id kaamkosh\/DATABASE_URL/, fail("ResourceNotFoundException")],
    ARNS,
  ]);
  await assert.rejects(() => service(noDb.ctx(), IMAGE), /secrets command first/);
  const noGemini = rig([
    ACCOUNT,
    [/describe-secret --secret-id kaamkosh\/GEMINI_API_KEY/, fail("ResourceNotFoundException")],
    ARNS,
    [/describe-services/, ok("None")],
  ]);
  await service(noGemini.ctx(), IMAGE);
  const create = noGemini.calls.find((c) => c.args.includes("create-express-gateway-service"));
  assert.deepEqual(
    JSON.parse(arg(create.args, "--primary-container")).secrets.map((s) => s.name),
    ["DATABASE_URL", "SARVAM_API_KEY", "LLM_API_KEY"],
  );
});

test("service: a role made a minute ago is retried up to five times; any other error is not", async () => {
  let n = 0;
  const waits = [];
  const slow = rig([
    ACCOUNT,
    ARNS,
    [/describe-services/, ok("None")],
    [
      /create-express-gateway-service/,
      () => (++n < 3 ? fail("Unable to assume the service linked role", 254) : ok()),
    ],
  ]);
  await service(slow.ctx({ sleep: async (ms) => waits.push(ms) }), IMAGE);
  assert.equal(n, 3);
  assert.deepEqual(waits, [20_000, 20_000]);

  let m = 0;
  const never = rig([
    ACCOUNT,
    ARNS,
    [/describe-services/, ok("None")],
    [
      /create-express-gateway-service/,
      () => {
        m++;
        return fail("Unable to assume the role", 254);
      },
    ],
  ]);
  await assert.rejects(() => service(never.ctx(), IMAGE), /creating the service failed/);
  assert.equal(m, 5);

  let k = 0;
  const other = rig([
    ACCOUNT,
    ARNS,
    [/describe-services/, ok("None")],
    [
      /create-express-gateway-service/,
      () => {
        k++;
        return fail("ValidationException: bad health check path", 254);
      },
    ],
  ]);
  await assert.rejects(() => service(other.ctx(), IMAGE), /bad health check path/);
  assert.equal(k, 1);
});

test("restart and delete: the service is named, and delete needs --yes", () => {
  const r = rig([ACCOUNT]);
  restart(r.ctx());
  const call = r.calls.find((c) => c.args.includes("update-service"));
  assert.deepEqual(
    [
      arg(call.args, "--cluster"),
      arg(call.args, "--service"),
      call.args.includes("--force-new-deployment"),
    ],
    ["default", "kaamkosh", true],
  );
  const d = rig([ACCOUNT]);
  assert.throws(() => remove(d.ctx(), false), /--yes/);
  assert.equal(
    d.calls.some((c) => c.args.includes("delete-express-gateway-service")),
    false,
  );
  remove(d.ctx(), true);
  assert.equal(
    arg(
      d.calls.find((c) => c.args.includes("delete-express-gateway-service")).args,
      "--service-arn",
    ),
    "arn:aws:ecs:ap-south-1:123456789012:service/default/kaamkosh",
  );
});

test("check: an AWS CLI without Express Mode, a missing key, or Docker down each fail it; all in order passes", () => {
  const good = rig([ACCOUNT, [/--version/, ok("aws-cli/2.99.0 Python/3.13\n")]]);
  assert.equal(check(good.ctx()), true);
  assert.ok(good.lines.some((l) => /knows ECS Express Mode/.test(l)));

  const old = rig([
    ACCOUNT,
    [/generate-cli-skeleton/, fail("Invalid choice", 252)],
    [/--version/, ok("aws-cli/2.6.2\n")],
  ]);
  assert.equal(check(old.ctx()), false);
  assert.ok(old.lines.some((l) => /aws-cli\/2\.6\.2\) does not know ECS Express Mode/.test(l)));

  const noKey = rig([ACCOUNT]);
  assert.equal(check(noKey.ctx({ env: { ...SECRET_VALUES, SUPABASE_DATABASE_URL: "" } })), false);
  const noOptional = rig([ACCOUNT]);
  assert.equal(
    check(noOptional.ctx({ env: { ...SECRET_VALUES, GEMINI_API_KEY: "" } })),
    true,
    "only a warning",
  );
  assert.ok(noOptional.lines.some((l) => l.startsWith("warn  .env has no GEMINI_API_KEY")));

  const noDocker = rig([ACCOUNT, [/docker version/, fail("Cannot connect", 1)]]);
  assert.equal(check(noDocker.ctx()), false);

  const noLogin = rig([[/sts get-caller-identity/, fail("Unable to locate credentials", 253)]]);
  assert.equal(check(noLogin.ctx()), false);
  assert.ok(
    noLogin.lines.some((l) => /not signed in to AWS: Unable to locate credentials/.test(l)),
  );
});

test("the command line: usage for none or a wrong word, a dry run calls nothing, delete needs --yes", async () => {
  const lines = [];
  const io = (extra = {}) => ({
    log: (m) => lines.push(m),
    env: SECRET_VALUES,
    s: settings({}, {}),
    sleep: async () => {},
    ...extra,
  });
  assert.equal(await main([], io()), 0);
  assert.equal(await main(["deploy"], io()), 2);
  assert.ok(lines.some((l) => l.startsWith("Usage:")));

  const r = rig();
  lines.length = 0;
  assert.equal(await main(["roles", "--dry-run"], io({ run: r.run })), 0);
  assert.equal(r.calls.length, 0, "a dry run runs nothing");
  assert.ok(lines.some((l) => l.startsWith("would run: aws iam create-role")));

  const refused = rig([ACCOUNT]);
  lines.length = 0;
  assert.equal(await main(["delete"], io({ run: refused.run })), 1);
  assert.ok(lines.some((l) => /run it again with --yes/.test(l)));
  assert.equal(
    refused.calls.some((c) => c.args.includes("delete-express-gateway-service")),
    false,
  );

  // `all` stops at the first failed check and touches nothing
  const old = rig([ACCOUNT, [/generate-cli-skeleton/, fail("Invalid choice", 252)]]);
  lines.length = 0;
  assert.equal(await main(["all"], io({ run: old.run })), 1);
  assert.equal(
    old.calls.some((c) => c.args.includes("create-role") || c.args.includes("create-secret")),
    false,
  );
});
