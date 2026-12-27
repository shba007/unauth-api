<div align="center">

<h1>UnAuth API</h1>
<p><strong>Global REST API Authentication Service built with Nitro v3, Bun, and Drizzle ORM.</strong></p>

<p>
  <a href="https://github.com/shba007/unauth-api/releases/latest">
    <img src="https://img.shields.io/github/v/release/shba007/unauth-api?style=flat-square&label=release" alt="latest release" />
  </a>
  <a href="https://github.com/shba007/unauth-api/actions/workflows/integrate.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/shba007/unauth-api/integrate.yml?branch=develop&style=flat-square&label=CI" alt="CI status" />
  </a>
  <a href="https://github.com/shba007/unauth-api/actions/workflows/deploy.yml">
    <img src="https://img.shields.io/github/actions/workflow/status/shba007/unauth-api/deploy.yml?style=flat-square&label=CD" alt="CD status" />
  </a>
  <a href="https://uptime.betterstack.com/?utm_source=status_badge">
    <img src="https://uptime.betterstack.com/status-badges/v3/monitor/10kju.svg" alt="uptime status" />
  </a>
  <a href="./LICENSE">
    <img src="https://img.shields.io/github/license/shba007/unauth-api?style=flat-square" alt="license" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/Nitro-v3-00DC82?style=flat-square&logo=nuxtdotjs&logoColor=white" alt="Nitro v3" />
  <img src="https://img.shields.io/badge/Bun-1.4+-000000?style=flat-square&logo=bun&logoColor=white" alt="Bun" />
  <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Drizzle-ORM-C5F74F?style=flat-square&logo=drizzle&logoColor=black" alt="Drizzle ORM" />
  <img src="https://img.shields.io/badge/Oxc-oxlint%20%2B%20oxfmt-FF6B00?style=flat-square" alt="Oxc" />
</p>

</div>

---

## Overview

UnAuth API is a containerized authentication microservice powering Google OAuth2, SMS OTP verification (via Fast2SMS), anonymous sessions, JWT access/refresh token rotation, and refresh-token revocation. It runs on Nitro v3 with Rolldown, Bun, Drizzle ORM (PostgreSQL / CockroachDB), and exposes an MCP health tool at `/mcp`.

### Features

- **Google OAuth2**: Authorization URL generation and server-side token/profile exchange.
- **SMS OTP Authentication**: Cryptographically random OTPs (`crypto.randomInt`), retry cooldowns, attempt lockouts, and constant-time comparison.
- **JWT Session Management**: Short-lived access tokens (`3m`), expiring refresh tokens (`30d`), and SHA-256 blocklist revocation on logout that survives restarts.
- **Anonymous & Registration Flows**: Signed webhook integration with HMAC-SHA256 verification headers.
- **Drizzle ORM**: Typed PostgreSQL/CockroachDB schema, SQL migrations, and idempotent seeding.
- **Health & MCP**: `/health` endpoint plus an MCP `health` tool at `/mcp`.
- **Containerized Swarm Deployment**: Multi-stage non-root Docker build with dedicated healthchecks and network isolation.

> [!NOTE]
> Rate limiting and shared KV storage (e.g., Redis) for multi-replica scaling are still on the roadmap.

---

## Quick Start

1. **Clone the repository**

   ```bash
   git clone https://github.com/shba007/unauth-api.git
   cd unauth-api
   ```

2. **Install dependencies and configure environment**

   ```bash
   bun install
   cp .env.example .env
   ```

3. **Start development**

   | Target        | Command          | Notes                                      |
   | :------------ | :--------------- | :----------------------------------------- |
   | Dev server    | `bun run dev`    | Starts Nitro v3 dev server                 |
   | Unit tests    | `bun test`       | Runs Bun test suite                        |
   | Lint & format | `bun run lint`   | Runs `oxlint --fix` (`oxfmt` via `format`) |
   | Secret scan   | `bun run detect` | Runs `betterleaks git` on repo history     |
   | Build         | `bun run build`  | Builds production server into `.output`    |

---

## Docker Deployment

Copy `.env.example` to `.env` and populate every required key before starting Compose. For `COCKROACH_URL` inside Docker/Swarm, use the service hostname `postgres`:

```text
postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@postgres:5432/<POSTGRES_DB>
```

### Local Build & Test (`docker-compose.yml`)

```bash
docker compose up -d --build
docker compose ps
curl http://localhost:2210/health
```

Validate both Compose files against `.env.example`:

```bash
docker compose --env-file .env.example config --quiet
docker compose --env-file .env.example -f docker-compose.prod.yml config --quiet
```

### Production Swarm (`docker-compose.prod.yml`)

```bash
# On the Swarm manager node
mkdir -p /root/unauth-api/data
chown -R 1000:1000 /root/unauth-api/data
set -a; source .env; set +a
docker stack deploy --compose-file docker-compose.prod.yml unauth

docker service ls
docker service ps unauth_app
```

- **Builder & Runner (`Dockerfile`)**: Multi-stage `oven/bun:1-alpine` image, `USER bun`, `--chown=bun:bun` on `.output`, and built-in `HEALTHCHECK` against `http://127.0.0.1:3000/health`.
- **Network Isolation**: `postgres` runs exclusively on the internal `back-tier` overlay network pinned to `node.role == manager`; `app` connects to both `front-tier` and `back-tier`.
- **Explicit Environment Mapping**: Both Compose files declare every variable explicitly under `environment:` via `${VAR}` (no `env_file:` or `:-fallback` defaults).

> [!WARNING]
> Swarm ignores `depends_on` and `.env` files — always export `.env` into your shell before running `docker stack deploy`. `app` currently runs with `replicas: 1` because `kv.db` stores sessions and revoked tokens on the local filesystem (`/app/data`). That folder must be writable by the container user (UID `1000`), or logins and logouts fail with `500`.

---

<details>
<summary><strong>Local Development & Architecture Notes</strong></summary>

### Requirements

- **Bun** `^1.2.9` (or Node `^22.11.0 || ^24.14.0`)
- **Docker** (for local Postgres / Compose / Swarm)
- **betterleaks** (optional, for secret scanning in `pre-commit` and `bun run detect`)

### Postman Workspace

`postman/` holds the API collections, environments, spec, mock, dataset, and MCP toolset. Open the repository folder in Postman, or run the collection with the Postman CLI:

```bash
postman collection run "./postman/collections/RESTful API" --environment "./postman/environments/Development.environment.yaml"
```

See [`WORKSPACE-README.md`](./postman/documents/WORKSPACE-README.md) before running the login requests, because they can send real SMS messages.

### Git Hooks & Code Quality

- **Pre-commit (`.husky/pre-commit`)**: Scans staged diffs with `betterleaks` (when installed), runs `oxlint --fix` and `oxfmt --write` on staged files, and re-stages formatted files.
- **Commit-msg (`.husky/commit-msg`)**: Enforces Conventional Commits via `commitlint`.
- **Formatting**: Configured in `.oxfmtrc.json` (`singleQuote`, no semicolons, `printWidth: 200`, LF line endings).
- **Linting**: Configured in `.oxlintrc.json` (correctness errors, suspicious/perf warnings).

</details>

---

## License

Published under the [MIT](./LICENSE) license.

<a href="https://github.com/shba007/unauth-api/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=shba007/unauth-api" alt="contributors" />
</a>