# KaamKosh on AWS

One script, `deploy.mjs`, puts the app on **Amazon ECS Express Mode**: one Fargate task behind a managed load balancer, with HTTPS, a public address (`https://<name>.ecs.<region>.on.aws`) and CloudWatch logs. It reads the keys from `.env` and stores them in **AWS Secrets Manager**, so nothing secret is ever typed into a console or a command line. The accounts and keys themselves are in [docs/architecture/infra-setup.md](../../docs/architecture/infra-setup.md).

Status: **written and tested offline, not yet run against a real AWS account.** The tests (`npm run test:infra`) drive every command with a fake AWS and check the exact calls; `--dry-run` prints them. The flags come from AWS's CLI reference for `create-express-gateway-service` and `update-express-gateway-service`. What no one has seen yet is AWS accepting them. The list of open points is at the end.

## What you need, once

| Need                                                | How                                                                                                                                                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A current AWS CLI v2**                            | `aws --version`. The one found on this Mac was 2.6.2, which does not know Express Mode; `check` says so. Install the current one from https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html |
| **An AWS login in the credits account**             | `aws configure sso` (or `aws configure`), then `export AWS_PROFILE=<profile>`. An admin of the account is simplest: the script makes IAM roles, an ECR repository, secrets and the service                          |
| **A default VPC with public subnets** in the region | New accounts have one. Express Mode uses it unless told otherwise                                                                                                                                                   |
| **Docker running**                                  | If `docker` on your PATH is not Docker (one Mac had it aliased to Podman), set `DOCKER=/path/to/docker`, and `DOCKER_CONTEXT` if you use one                                                                        |
| **The live keys in `.env`**                         | `SUPABASE_DATABASE_URL` (Supabase's session pooler address), `SARVAM_API_KEY`, `LLM_API_KEY` (Groq), `GEMINI_API_KEY`. The Claude key is never sent: the deployed link runs on Groq and Gemini                      |
| **Optional: `infra/aws/deploy.env`**                | `cp infra/aws/deploy.env.example infra/aws/deploy.env`. Region, sizes, names. Every line has a default                                                                                                              |

## First deploy

```bash
npm run deploy:aws -- check
npm run deploy:aws -- all --dry-run
npm run deploy:aws -- all
```

`check` changes nothing: it tests the CLI, your login, Docker and that `.env` holds each key (names only). `--dry-run` prints every command, with a key's length but never its value. `all` then runs, in order: the two IAM roles, the secrets, the image build and push, the service, and `status`. The first service takes **5 to 10 minutes**: the load balancer, the certificate and a health check that needs five good answers 30 seconds apart. The first start of the app seeds the empty database with the sample world and the demo logins.

When `status` shows the address:

1. Put it in `deploy.env` as `LIVE_URL` and run `npm run deploy:aws -- service`. The work-passport links the app makes are built from it.
2. Run `scripts/smoke.sh https://<the address>`.
3. Add an UptimeRobot check on `/api/health` every 5 minutes. It also keeps the Supabase project from pausing.

## Later

| To                            | Run                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------- |
| Ship new code                 | `all`. Every run pushes a new image tag; ECS redeploys only when the image changes                      |
| Change a key                  | edit `.env`, then `secrets`, then `restart`. A task reads its secrets when it starts                    |
| See the state and the address | `status`                                                                                                |
| Read the logs                 | CloudWatch Logs, the group `/aws/ecs/default/<service>-…` (Express Mode names it)                       |
| Stop paying                   | `delete --yes` removes the service; Express Mode then removes its load balancer once no service uses it |

`delete` leaves the roles, the secrets and the images. To remove them as well:

```bash
aws ecr delete-repository --repository-name kaamkosh --force
for s in DATABASE_URL SARVAM_API_KEY LLM_API_KEY GEMINI_API_KEY; do
  aws secretsmanager delete-secret --secret-id kaamkosh/$s --force-delete-without-recovery
done
aws iam delete-role-policy --role-name kaamkosh-ecs-execution --policy-name kaamkosh-secrets
for r in kaamkosh-ecs-execution kaamkosh-ecs-infrastructure; do
  for p in $(aws iam list-attached-role-policies --role-name $r --query 'AttachedPolicies[].PolicyArn' --output text); do
    aws iam detach-role-policy --role-name $r --policy-arn $p
  done
  aws iam delete-role --role-name $r
done
```

## What it sets, and why

| Setting       | Value                                                      | Why                                                                                                                                                                                                                     |
| ------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tasks         | exactly one (`minTaskCount` and `maxTaskCount` 1)          | The login limits, the provider switches and the live-update streams live in the process (plan decision 21). A deploy runs a canary, so two tasks overlap for a few minutes                                              |
| `TRUST_PROXY` | `true`                                                     | One proxy hop, the load balancer. Without it every visitor shares one login-attempt limit                                                                                                                               |
| `LLM_ORDER`   | `groq,gemini`                                              | The deployed link never uses Claude. The Claude key is not in the secrets either                                                                                                                                        |
| Keys          | one secret each, `kaamkosh/<NAME>`, as container variables | The execution role may read only `kaamkosh/*`. The database address is stored as `DATABASE_URL`, from `SUPABASE_DATABASE_URL` in `.env` (whose own `DATABASE_URL` is the local one; the script refuses a local address) |
| Health check  | `/api/health`                                              | The app's own                                                                                                                                                                                                           |
| Size          | 0.5 vCPU, 1 GB, x86-64                                     | The app waits on the database and the model more than it computes. Raise `CPU` and `MEMORY` in `deploy.env` if it is slow                                                                                               |
| Image         | `infra/Dockerfile`, `linux/amd64`, tag `<commit>-<time>`   | The web app is in the image when `frontend/` builds                                                                                                                                                                     |
| Region        | `ap-south-1` (Mumbai)                                      | Next to the Supabase database                                                                                                                                                                                           |

Cost, an **estimate** from list prices that was not checked against AWS's price pages: the load balancer, its public addresses and one 0.5 vCPU task come to about $1.5 to $2 a day in Mumbai, so a week or two is covered by credits.

## Not yet verified

- **That AWS accepts these calls.** Nothing has been run against an account. If `create-express-gateway-service` refuses a flag, the message names it; the call is built in `service()` in `deploy.mjs`.
- **That Express Mode runs in `ap-south-1`.** Not confirmed from AWS's pages. If it does not, set `AWS_REGION` to a region where it does; the database stays in Mumbai, so each request pays a little latency.
- **`restart`** uses `update-service --force-new-deployment` on the ECS service Express Mode manages. If AWS refuses it, `all` redeploys too.
- **`status`** reads the address from `activeConfigurations[0].ingressPaths[0].endpoint` of `describe-express-gateway-service`. If the shape differs it prints "no address yet"; the ECS console shows the address.
- **IAM timing.** A role made seconds ago may not be usable yet. `service` retries up to five times, 20 seconds apart, when the error says ECS cannot assume a role.

## Files

| File                 | What                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------ |
| `deploy.mjs`         | The script. No dependencies: Node's built-ins, the `aws` CLI and Docker              |
| `deploy.test.mjs`    | Its tests, with a fake `aws` and `docker` (`npm run test:infra`, part of `npm test`) |
| `deploy.env.example` | The non-secret settings, with their defaults                                         |
