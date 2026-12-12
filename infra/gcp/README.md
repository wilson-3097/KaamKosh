# KaamKosh on Google Cloud Run

One container (`infra/Dockerfile`) serves the API and the built web app on port 8080. Cloud Run gives it HTTPS and a
`*.run.app` address. The database stays Supabase (Mumbai); the keys go into Secret Manager.

## What the script sets, and why

| Setting                                       | Why                                                                                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--min-instances=1` and `--no-cpu-throttling` | The 20 s sweep that saves unanswered held sentences needs a running process, even with no request                                                  |
| `--max-instances=1`                           | The rate limits (40 sentences a minute per user, sign-up and login tries) and provider switches are in memory; a second instance would double them |
| `TRUST_PROXY=true`                            | Cloud Run is one proxy hop. Without it every visitor looks like one address and shares one sign-up limit (10 an hour)                              |
| `LLM_ORDER=groq,gemini`                       | The live link never uses Claude                                                                                                                    |
| `asia-south1`                                 | Same city as the Supabase database                                                                                                                 |

## Steps

1. **Once, by you.**

   ```bash
   brew install --cask google-cloud-sdk
   gcloud auth login
   ```

   Create a Google Cloud project, link a billing account to it, and note the project **id**.
2. **Settings.** `cp infra/gcp/deploy.env.example infra/gcp/deploy.env` and put the project id in `GCP_PROJECT`.
   `.env` must hold `SUPABASE_DATABASE_URL` (the session-pooler address) and, for the mic and the model,
   `SARVAM_API_KEY`, `LLM_API_KEY`, `GEMINI_API_KEY`.
3. **Look first.** `npm run deploy:gcp -- check` (read only), then `npm run deploy:gcp -- all --dry-run` prints every
   command and calls nothing.
4. **Deploy.** `npm run deploy:gcp -- all`: check, enable the APIs, copy the keys into Secret Manager, build the image
   for linux/amd64, push it, deploy, print the address and `/api/health`. Run it again for every later deploy.
5. **Try it.** Open the printed address. Log in, say one sentence, try the mic (HTTPS is on).
6. **Address.** Put the final address in `LIVE_URL` in `deploy.env` and run `npm run deploy:gcp -- service`.

Single commands: `check`, `enable`, `secrets`, `image`, `service`, `status`, `delete --yes`.
After a key changes in `.env`: `secrets`, then `service`.

## Try the image on this machine first

```bash
docker build --platform linux/amd64 -f infra/Dockerfile -t kaamkosh .
```

```bash
docker run --rm --platform linux/amd64 -p 127.0.0.1:8090:8080 -e DATABASE_URL=postgres://kaamkosh:kaamkosh@host.docker.internal:5442/kaamkosh kaamkosh
```

Then open `http://localhost:8090`. The address above is the compose database (`docker compose up -d db`); port 8090
keeps clear of the compose app on 8080. For the mic and the model add `--env-file .env` before the `-e`, so no key is
typed on a command line.

The image sends compressed files and long-lived cache headers for hashed files itself, so it needs no nginx in front.

## Deploy on every release branch (Cloud Build)

`infra/gcp/cloudbuild.yaml` builds the image, pushes it and gives it to the service. A trigger runs it on every push
to a branch whose name starts with `release-`, the first push included. It only swaps the image: the settings and
secrets stay as `npm run deploy:gcp` left them, so deploy once by hand (the steps above) before the first build.
That first deploy makes the Artifact Registry repository, the secrets and the service; until it is done the build
stops at its first step and says so.

1. **APIs.** `gcloud services enable cloudbuild.googleapis.com --project=<project>`.
2. **Connect the repository.** In the console: Cloud Build, Repositories, 2nd gen, Create host connection, GitHub,
   region `asia-south1`. It opens GitHub to install the Cloud Build app on the repository, which only an owner or
   admin of the repository can do. Then link the repository to the connection.
3. **An account for the builds.** A trigger must name the service account it runs as.

   ```bash
   gcloud iam service-accounts create kaamkosh-deployer --project=<project>
   ```

   Give `kaamkosh-deployer@<project>.iam.gserviceaccount.com` these roles on the project:
   `roles/artifactregistry.writer` (push the image), `roles/run.admin` (deploy), `roles/logging.logWriter` (the
   build log). And on the account the service runs as (`<project number>-compute@developer.gserviceaccount.com`):
   `roles/iam.serviceAccountUser`, so a build may deploy a revision that runs as it.
4. **The trigger.**

   ```bash
   gcloud builds triggers create github --name=kaamkosh-release --project=<project> --region=asia-south1 --repository=projects/<project>/locations/asia-south1/connections/<connection>/repositories/<repository> --branch-pattern='^release-' --build-config=infra/gcp/cloudbuild.yaml --service-account=projects/<project>/serviceAccounts/kaamkosh-deployer@<project>.iam.gserviceaccount.com
   ```

   The pattern is a search, so the `^` matters: without it `my-release-test` would match too. The connection,
   the repository and the trigger must be in the same region.
5. **Try it.** Push a branch such as `release-v1.0.1` and watch Cloud Build, History. A build takes a few minutes.

The build does not run the tests: GitHub Actions checks every push on its own, and the trigger does not wait for it.
Cut a release branch from a commit whose checks passed. A new revision takes the traffic only once it has started,
so a build that breaks the start leaves the old revision serving.

## The speech socket and the request timeout

The live speech socket (`/api/stt/stream`) lasts one spoken turn, 35 seconds at most, because the server closes it at that
ceiling. So the 60 second Cloud Run request timeout (`--timeout=60`) stays as it is.

## Real OTP by SMS

Off unless you set it: with `OTP_PROVIDER` unset (or `demo`) the link behaves as before and shows the code on screen.

- **The switch.** `OTP_PROVIDER=messagecentral` in `deploy.env`. The script then stops sending `SHOW_OTP=true`; the app hides the code and sends an SMS instead. `LOGIN_LIMITS` is not changed, and the OTP limits below are never lifted by it.
- **The two secrets.** `MESSAGECENTRAL_CUSTOMER_ID` and `MESSAGECENTRAL_KEY` go in `.env` (the key is the Base64 of the account password) and are stored like the other secrets. They are needed only for this provider; `check` fails with one line naming whichever is missing.
- **Twilio instead.** `OTP_PROVIDER=twilio` sends through Twilio Programmable Messaging. `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN` go in `.env` (stored as secrets, `check` names whichever is missing). `deploy.env` needs `TWILIO_FROM` (a number such as `+1...`) or `TWILIO_MESSAGING_SERVICE_SID` (starts with `MG`). Here we make the code ourselves and keep only a salted hash of it, valid for 5 minutes; Twilio only carries the text. Sending to Indian numbers from a non-Indian Twilio number depends on Twilio's India rules (registration, sender and regional permissions), so do a real send first. `scripts/set-otp-keys.sh --twilio` writes the credentials into `.env`.
- **The limits.** Optional in `deploy.env`, passed through only when set: `OTP_DAILY_CAP` (sends a day, whole app, default 100), `OTP_PER_PHONE_10MIN` (3), `OTP_PER_PHONE_DAY` (10), `OTP_PER_IP_HOUR` (40).
- **Demo and judge numbers.** The 17 published numbers never reach the SMS provider; they keep their fixed codes.

Before you switch it on, do two checks with a real phone:

1. Send one real code to a number on each of Jio, Airtel and Vi, and confirm each SMS arrives (sender "UTOMOB") and the code is accepted.
2. Ask for a code, wait 90 seconds, then type it once. That shows how long a code really stays valid; the app trusts the provider's own value.

## A domain (optional)

The `.run.app` address is already HTTPS. For your own name:

- Buy one (Namecheap, Porkbun, GoDaddy India, Hostinger: `.xyz`, `.site`, `.in`, `.app`), or take a free subdomain
  such as `*.is-a.dev`.
- Easiest: put Cloudflare (free) in front, with a CNAME from `app.yourdomain.com` to the `.run.app` host.
- Or map it in Cloud Run: `gcloud beta run domain-mappings create --service kaamkosh --domain app.yourdomain.com --region asia-south1`,
  then add the DNS records it prints. In `asia-south1` this is a preview feature; the certificate can take up to an hour.

## Before submission

- Reseed the live Supabase database once and stop any local app pointed at it.
- Rotate every key after the finale.
- Never put a key in `deploy.env`, a commit or chat.
