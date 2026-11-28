# KaamKosh

Manage Work. Remember Work. Prove Work.

A voice-first job log for repair technicians and small service shops: say what you did, and the job is saved.

Work in progress.

## Layout

| Folder      | What it holds                                                   |
| ----------- | --------------------------------------------------------------- |
| `backend/`  | The API server (Fastify, Postgres). Imports nothing from an app |
| `frontend/` | The installable web app (React, Vite)                           |
| `mobile/`   | The React Native app. Not started                               |
| `shared/`   | Types, labels and sample lines used by every app                |
| `canvas/`   | The screen designs (one HTML file per screen)                   |
| `docs/`     | Specs, system design, API reference, infra setup, the bug log   |
| `infra/`    | The Dockerfile                                                  |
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

The whole app, as judges will run it: `docker compose up`, then open http://localhost:8080. Keys are optional and go only in `.env`, never in a commit. Providers, keys and the live link: [docs/infra-setup.md](docs/infra-setup.md).

## The web app

```bash
npm install
npm run dev:frontend
```

Then open http://localhost:5173. For now every call goes to a mock API that lives in the browser (`frontend/src/api/mock`), so no backend is needed and the sample logins above work. The seam is `frontend/src/api/index.js`: the live API replaces the mock there. Until it does, the web app that `docker compose up` serves at http://localhost:8080 is the same mock build: it runs, but it does not call the API (the API itself is live and tested: [docs/api_completion.md](docs/api_completion.md)). The adapter's mapping: [docs/frontend-integration-notes.md](docs/frontend-integration-notes.md). `window.kkMockReset()` in the browser console puts the sample data back. The app installs on a phone (manifest, icons and a service worker that caches the app shell only). Design and decisions: [docs/superpowers/specs/2026-11-28-frontend-design.md](docs/superpowers/specs/2026-11-28-frontend-design.md).
