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
| `canvas/`   | The screen designs and the screen-to-API checklist              |
| `docs/`     | Specs, system design, infra setup, the bug log                  |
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
