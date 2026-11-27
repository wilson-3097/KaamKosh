# KaamKosh

Manage Work. Remember Work. Prove Work.

A voice-first job log for repair technicians and small service shops: say what you did, and the job is saved.

Work in progress.

## Run it (team)

Node 24 (`nvm use`) and Docker or Podman.

```bash
cp .env.example .env
docker compose up -d db
npm install
npm run dev:api
```

The whole app, as judges will run it: `docker compose up`, then open http://localhost:8080. Keys are optional and go only in `.env`, never in a commit.
