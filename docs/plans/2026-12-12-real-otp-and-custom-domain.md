# Plan: real OTP for any number, and one stable short link

**Written:** 12 December 2026. **Status:** plan only, nothing built, nothing bought, nothing deployed.
**Constraint:** the finale is on 13 December. Anything that needs registration or approval may not finish in time, so each plan has a same-day path and a later path.

---

## Part 1. Real OTP by SMS for any phone number

### Today

- `POST /api/login/otp` returns the account's OTP to the screen when `SHOW_OTP` is on (`backend/src/routes/auth.ts:266`). A new number gets a solo shop and a random 6-digit code stored on the `user` row.
- `POST /api/login` compares the typed code with `user.otp` (`auth.ts:354`). No SMS is sent anywhere.
- Demo and judge accounts have fixed codes in `backend/src/config.ts:157-169` (111111 to 555555, and the judge kits).
- Auth is a bearer token, not a cookie (`frontend/src/api/live/http.js:65`). That matters for Part 2.

### The India constraint

Every commercial SMS to an Indian number must go through TRAI's **DLT** system: a registered business entity, a sender ID and an approved template. Approval takes 24 hours to a week. No serious provider offers an ongoing free daily SMS tier in India; they give one-time trial credits. The only realistic routes for us are providers that **carry the DLT registration themselves**.

### Options

| Option | DLT on us? | Free allowance | Paid price | Work for us | Fit |
|---|---|---|---|---|---|
| **A. Message Central VerifyNow** | No (they say they handle it) | "Free test OTPs" (amount not published; their blog says ₹500 credits) | ₹0.30 per OTP | Server only: one send call, one verify call | **Recommended.** About ₹30 a day at 100 OTPs. Claims are from their marketing pages: verify at signup |
| **B. Firebase Phone Auth (Identity Platform)** | No (Google sends) | First 10 SMS a day free | About $0.07 per SMS to India after that (about ₹6) | Firebase SDK and reCAPTCHA in the frontend; `firebase-admin` token check on the server; Blaze billing on the GCP project | Good fallback; same GCP project; costly past 10 a day |
| C. 2Factor, Fast2SMS, MSG91, SMSGatewayHub | **Yes** | ₹50 to ₹2,500 trial credits | ₹0.10 to ₹0.45 | DLT registration first | Cheapest long-term, not before the finale |
| D. Voice OTP (e.g. Edesy) | No | 100 free credits | Not checked | Server only | A call instead of an SMS; odd for login |
| E. Email OTP (Resend, Brevo) | No | About 100 to 300 a day free | Free at our scale | Server only | Our users log in by phone, not email |

**Recommendation:** build a small provider interface, ship **A** as the provider, keep **B** as a later fallback, and keep the current shown-code path as the **demo** provider. The demo and judge accounts stay on their fixed codes, so the stage demo never depends on SMS.

### Design

**Provider switch (env):** `OTP_PROVIDER=demo | messagecentral | firebase` (default `demo`, which is today's behaviour). `SHOW_OTP` stays, but it is forced off whenever a real provider is set.

**Server, `backend/src/otp/`** (new, strict TypeScript):

- `provider.ts`: `interface OtpProvider { send(phone): Promise<{ ref: string }>; verify(phone, code, ref): Promise<boolean> }`. Injected `fetch`, as `tts.ts` and `stt.ts` already do.
- `messagecentral.ts`: the send and validate calls from their developer docs. **Read their API docs before coding; do not guess endpoints or auth headers.** Keys in `.env` and Secret Manager only.
- `demo.ts`: today's behaviour, unchanged.

**Routes, `auth.ts`:**

- `POST /api/login/otp {mobile}`: validate it as a 10-digit Indian number. Fixed-code demo and judge accounts answer as today. Any other number: check limits, call `provider.send`, store `{phone, ref, expires_at, attempts}` in a new `otp_request` table, and return `{sent: true}` with no code.
- `POST /api/login {mobile, otp}`: demo accounts as today. Otherwise load the latest open `otp_request`, refuse if it expired or had 5 attempts, call `provider.verify` (or compare locally when the provider returns the code to us). On success, create the account if it is new (today's solo-shop path) and issue the token.

**Limits (the cost and abuse guard):**

| Limit | Value | Env |
|---|---|---|
| Per phone | 3 sends per 10 minutes, 10 per day | `OTP_PER_PHONE_*` |
| Per IP | 10 sends per hour | `OTP_PER_IP_HOUR` |
| Whole app | **100 sends per day**, then "Try again tomorrow" | `OTP_DAILY_CAP=100` |
| Code | 6 digits, 5 minutes, 5 tries | |

Counters live in Postgres (not process memory), so they survive a restart. Codes are never logged; compare codes in constant time; keep `LOGIN_LIMITS` on in production.

**Frontend, login screen:**

- "Send code", then a code box with a 30-second resend timer.
- Errors: wrong code, expired, too many tries, daily cap reached, SMS failed ("Try again in a minute").
- Hide the shown-code hint when the server says the code was sent by SMS.
- All new strings in en, hi, kn, bn, ta.

**Migration:** `otp_request (id, phone, provider, ref, created_at, expires_at, attempts, ip)` plus an index on `(phone, created_at)`. Keep `user.otp` for demo accounts.

**Tests (mocked fetch, no real SMS):**

- The send then verify path.
- Wrong code, expired, and 5 tries.
- Each limit, including the daily cap.
- Demo accounts unchanged.
- A provider error gives a clear message and saves nothing.
- `SHOW_OTP` is forced off with a real provider.
- The new-number signup still creates the solo shop.

**Real check:** 2 to 3 real SMS to our own phones, with Wilson's OK.

### Steps and order

1. Sign up for Message Central. Confirm: no DLT on us, the free credit amount, the price, and the signup documents needed (GST or business proof?). **If signup needs business documents we cannot give by tomorrow, stop and switch to option B.**
2. Build the interface, the demo provider, the migration and the limits, with tests (half a day).
3. Build the Message Central provider and test it with mocked fetch, then 2 to 3 real sends.
4. Build the frontend login changes and strings.
5. Add the keys to Secret Manager and redeploy, **only when Wilson says deploy**.

**Not for the finale:** the demo accounts already work, and judges can be given the demo numbers. Real SMS can be switched on after the finale with `OTP_PROVIDER`.

### Risks

- The provider's "no DLT" claim fails in practice (messages blocked): fall back to Firebase.
- A cost spike from abuse: the daily cap of 100 holds the worst case at about ₹30 a day on A, about ₹540 a day on B.
- SMS delays at the venue: keep the demo accounts.

---

## Part 2. One short link that never changes

### First, what changes today

The Cloud Run link (`kaamkosh-f3bpj54bcq-el.a.run.app`) **does not change on a redeploy**. It changes only if the service name, project or region changes. So if links have been changing, the cause is deploying under a new service or project; keep `SERVICE_NAME=kaamkosh` and the same project, and it stays. A short name is still worth having for the stage and the deck.

### The constraint

Cloud Run's own **domain mapping is not available in asia-south1 (Mumbai)**, which is our region. Google's alternatives are a global load balancer (about $18 a month and more setup) or **Firebase Hosting rewrites**, which do support asia-south1, are free, and give free SSL.

### Options

| Option | Cost | Time | Result |
|---|---|---|---|
| **A. Firebase Hosting rewrite, free subdomain** | Free (Hosting free tier; the project is already on billing) | About 30 minutes | `kaamkosh.web.app` (if the name is free), or similar. **Recommended for the finale** |
| **B. A + our own domain** | About ₹150 to ₹800 for the first year (cheap .xyz, .site or .in offers); renewals are higher, so check the renewal price | About 1 hour, plus DNS wait (minutes to a few hours) | e.g. `kaamkosh.in` or `kaamkosh.xyz` |
| C. Cloudflare in front (proxy or Worker) | Free, plus the domain | 1 to 2 hours | Works, but there is more to configure and debug |
| D. Global load balancer with a serverless NEG | About $18 a month | 1 to 2 hours | Overkill for us |
| E. Free subdomain services (eu.org, is-a.dev) | Free | Days, manual review | Too slow |

**Where to buy a domain (for B):** Cloudflare Registrar (sells at cost, no first-year trick) or Porkbun for honest renewal prices; Hostinger, Namecheap and GoDaddy India for cheap first-year deals. Prices found: .in from about $2 first year (renewal about $5.50 to $8), .xyz from about $1 to $2 first year (renewal about $14 to $15). **Check the renewal price before buying.** Buying needs Wilson's go-ahead and his card.

### Steps for A, then B

1. In the existing GCP project, add Firebase (console, "Add Firebase to project"), then `npm i -g firebase-tools` and `firebase login` (Wilson runs the login).
2. Create a Hosting site named `kaamkosh` (or the nearest free name).
3. Add `firebase.json` at the repo root:

```json
{
  "hosting": {
    "site": "kaamkosh",
    "public": "infra/firebase-empty",
    "rewrites": [
      { "source": "**", "run": { "serviceId": "kaamkosh", "region": "asia-south1" } }
    ]
  }
}
```

   Here `infra/firebase-empty` holds a placeholder `index.html` only. Everything goes to Cloud Run, which keeps serving the app as today.
4. `firebase deploy --only hosting` (only when Wilson says deploy). Open `https://kaamkosh.web.app` and test login, voice, `/api/tts` and an upload.
5. Add the new origin to `CORS_ORIGINS` if anything calls across origins (the app is same-origin, so likely nothing to do).
6. **For B:** buy the domain, then in Firebase Hosting choose "Add custom domain" and add the TXT and A records it shows at the registrar. SSL is issued automatically.
7. Update the deck's last slide, the README and the stage plan with the new link.

### Things to check (Firebase Hosting in front of Cloud Run)

- **Cookies:** Hosting passes only a cookie named `__session`. We use bearer tokens, so login is unaffected.
- **Timeout:** about 60 seconds per request through Hosting. Our longest call (`/api/say`) caps at 30 seconds, so it fits.
- **Body size:** voice uploads are capped at 800 KB, well under Hosting's limit.
- **Caching:** Hosting may cache responses. Our server sends `no-cache` on everything except hashed assets; confirm in the browser that `/api/*` is never cached.
- **Latency:** Google lists asia-south1 as supported but not as a best-performance region for rewrites. Measure the extra delay on a voice save.
- **Service worker:** the new origin installs fresh; the old `run.app` link keeps working.

### Decisions for Wilson

1. OTP: Message Central (₹0.30 per OTP) first, or Firebase (10 a day free, then about ₹6 each)?
2. Domain: is `kaamkosh.web.app` enough for the finale, or buy a domain now (which TLD, and the budget)?
3. Who runs `firebase login` and the deploy, and when?
