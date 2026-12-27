# UnAuth API

<p align="center">
  <a href="https://uptime.betterstack.com/?utm_source=status_badge">
    <img src="https://uptime.betterstack.com/status-badges/v3/monitor/10kju.svg" alt="uptime status">
  </a>
</p>

> Global REST API Authentication Service

- 🐋 Containerized
- 🪄 CI/CD (GitHub Actions)
- ⚡️ API Route Caching
- 📐 Analytics

- [ ] Rate Limiting
- [ ] Shared KV storage (Redis) for multi-replica scaling

## Environment Setup

Copy `.env.example` to `.env` and fill in every value:

```bash
cp .env.example .env
```

For `COCKROACH_URL` inside Docker Compose / Swarm, use the service hostname `postgres`:

```text
postgresql://<POSTGRES_USER>:<POSTGRES_PASSWORD>@postgres:5432/<POSTGRES_DB>
```

## Local Build & Test

`docker-compose.yml` builds locally (`build: .`), exposes `app` on `localhost:2210` and `postgres` on `localhost:5432`, and waits for database health before starting the API:

```bash
docker compose up -d --build
docker compose ps
curl http://localhost:2210/api/health
```

Validate both Compose files against `.env.example`:

```bash
docker compose --env-file .env.example config --quiet
docker compose --env-file .env.example -f docker-compose.prod.yml config --quiet
```

## Production Deployment (Docker Swarm)

`docker-compose.prod.yml` uses the prebuilt registry image (`ghcr.io/shba007/unauth-api:latest`), isolates `postgres` on the internal `back-tier` overlay network, and attaches `app` to both `front-tier` and `back-tier`.

1. Initialize Swarm on the Manager Node

```bash
docker swarm init --advertise-addr <MANAGER-IP>
```

2. Join Worker Nodes to the Swarm

```bash
docker swarm join --token <WORKER-TOKEN> <MANAGER-IP>:2377
```

3. Check Node Status

```bash
docker node ls
```

4. Create the data directory on the manager node for the `unauth_data` bind mount

```bash
mkdir -p /root/unauth-api/data
```

5. Export `.env` and deploy the stack (Swarm ignores `.env` and `depends_on`)

```bash
set -a; source .env; set +a
docker stack deploy --compose-file docker-compose.prod.yml unauth
```

6. Verify

```bash
docker service ls
docker service ps unauth_app
```

> **Note:** `app` currently runs with `replicas: 1` because `kv.db` uses local filesystem storage (`/app/data`). Switch `kv.db` to a shared store (e.g., Redis) before scaling to multiple replicas.

## License

Published under the [MIT](https://github.com/shba007/unauth-api/blob/main/LICENSE) license.
<br><br>
<a href="https://github.com/shba007/unauth-api/graphs/contributors">
<img src="https://contrib.rocks/image?repo=shba007/unauth-api" />
</a>