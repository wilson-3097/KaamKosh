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
