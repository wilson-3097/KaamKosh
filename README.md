# KaamKosh

Manage Work. Remember Work. Prove Work.

A voice-first job register for Indian trade shops (garage, electrician, plumber, AC and appliance repair). Say one sentence in Hindi, Hinglish or English ("Sharma ji ki Swift, brake pad badle, 1500, 500 advance mila") and the job, the priced tasks, the bill, the advance and the balance exist. No form, no typing.

**What the backend does, so the app only has to draw it**

- Reads speech (Sarvam) and text with rules first and a model (Claude, Groq or Gemini) second; the rules are the ceiling, so a wrong model answer cannot save a wrong rupee.
- Read-back, then save: a sentence can be held for 4 seconds ("haan" / "nahi" / tap) before it is written.
- Every reply carries a receipt: what happened, what changed (before and after), success or failure and why, and the next actions.
- Priced tasks, advance, part payment and due, in Indian rupee grouping; all labels and dates in both scripts.
- Around the mic: "try saying" hints, a morning line, a value strip, and a ready WhatsApp bill or reminder.
- Roles: solo owner, manager, technician (Work Passport). Hisaab, the Ask chat, customers and CSV export.

Status: backend feature-complete for the designed screens; the web app is being connected to it. Due Mon 30 Nov 2026.

## Layout

| Folder      | What it holds                                                   |
| ----------- | --------------------------------------------------------------- |
| `backend/`  | The API server (Fastify, Postgres). Imports nothing from an app |
| `frontend/` | The installable web app (React, Vite)                           |
| `mobile/`   | The React Native app. Not started                               |
| `shared/`   | Types, labels and sample lines used by every app                |
| `canvas/`   | The screen designs (one HTML file per screen)                   |
| `docs/`     | Specs, system design, API reference, infra setup, the bug log   |
| `infra/`    | The Dockerfiles (API, web), the nginx config, the AWS deploy    |
| `scripts/`  | `smoke.sh`, the end-to-end check run by CI and before a release |

`docker-compose.yml` stays at the root so that `docker compose up` works from a fresh clone.

## Logins

Seeded sample users. Mobile and OTP: Imran, solo, `9000000001` / `1111`. Meena, manager, `9000000002` / `2222`. Raju, technician, `9000000003` / `3333`. Salim `9000000004` / `4444`. Deepak `9000000005` / `5555`.

## Run it (team)

Node 24 (`nvm use`) and Docker Desktop, running. Not Podman: judges run Docker.

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run dev:backend
```

The whole app, as judges will run it: `docker compose up`, then open http://localhost:8080. Three containers start: `db` (Postgres), `api` (the backend) and `web` (nginx with the built frontend). The browser talks only to `web`; it passes every `/api` call to `api` over the compose network, so there is one origin and no CORS. The API alone is also on http://localhost:8081 for curl. Keys are optional and go only in `.env`, never in a commit: with none set the app still runs (typed sentences are read by rules, and the mic uses the browser's own speech recognition where it has one). Providers, keys and the live link: [docs/infra-setup.md](docs/infra-setup.md).

| In `.env`              | What it changes                                                          |
| ---------------------- | ------------------------------------------------------------------------ |
| `API_BIND=0.0.0.0`     | Opens the app (port 8080) to your network, for a phone on the same Wi-Fi |
| `WEB_PORT`, `API_PORT` | Other ports on this machine than 8080 (app) and 8081 (API alone)         |

## The web app

```bash
npm install
npm run dev:frontend
```

Then open http://localhost:5173. The dev server passes `/api` to http://localhost:8080, so start the backend first (`npm run dev:backend`, or `docker compose up`). Every screen calls the API through one seam, `frontend/src/api/index.js`; the HTTP adapter and the mapping from the server's shapes to the screens' are in `frontend/src/api/live`. What is mapped and why: [docs/frontend-integration-notes.md](docs/frontend-integration-notes.md). The API reference: [docs/api_completion.md](docs/api_completion.md).

To work on screens with no backend, `VITE_API=mock npm run dev:frontend` answers every call from a mock in the browser (`frontend/src/api/mock`; the tests run on it too). `window.kkMockReset()` in the console puts its sample data back. A build never carries the mock: it would need both `VITE_API=mock` and `VITE_ALLOW_MOCK_BUILD=true`, and the Docker image pins `VITE_API=live`.

The app installs on a phone (manifest, icons and a service worker that caches the app shell only; `/api` is never cached). Design and decisions: [docs/superpowers/specs/2026-11-28-frontend-design.md](docs/superpowers/specs/2026-11-28-frontend-design.md).
