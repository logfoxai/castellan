<div align="center">
  <picture>
    <source srcset="assets/castellan-lockup-dark.svg" media="(prefers-color-scheme: dark)" />
    <source srcset="assets/castellan-lockup-light.svg" media="(prefers-color-scheme: light)" />
    <img src="assets/castellan-lockup-light.svg" height="56" alt="castellan" />
  </picture>

  <p><strong>Lightweight deployment control &amp; monitoring for docker-compose</strong></p>

  <p>
    <a href="https://castellan.logfox.ai">Docs</a>
    ·
    <a href="https://github.com/logfoxai/castellan">GitHub</a>
    ·
    <a href="https://github.com/logfoxai/castellan/pkgs/container/castellan">GHCR</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/SemVer-2.0.0-blue" alt="SemVer" />
    <img src="https://img.shields.io/badge/Conventional%20Commits-1.0.0-yellow.svg" alt="Conventional Commits" />
    <a href="https://github.com/mhweiner/autorel"><img src="https://img.shields.io/badge/%F0%9F%9A%80%20AutoRel-2D4DDE" alt="AutoRel" /></a>
    <a href="https://opensource.org/licenses/MIT"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/status-beta-orange.svg" alt="Beta" />
  </p>

  <p>
    Polls your registry, rolls out updates safely, verifies health, rolls back on failure — with an optional dashboard, HTTP API, and a CLI for CI settle gates.
  </p>

  <p>
    <img src="assets/screenshot.png" alt="Castellan dashboard" width="100%" />
  </p>
</div>

> **Beta.** APIs and setup may change before v1.0. Test in staging before trusting it in production.

# Overview

Castellan is a **single-container sidecar** for docker-compose — a practical **Watchtower replacement** with health verification, rollback, and an optional dashboard. [Watchtower is archived and no longer in development](https://github.com/containrrr/watchtower); Castellan is compose-native and safety-first.

Setup uses **compose labels + `CASTELLAN_*` env vars** — no Castellan config file. Run with Docker Compose, `docker run`, or `npm run dev` (export env vars in your shell). See [Configuration reference](#configuration-reference).

Day-to-day ops: use the **dashboard**. Automation / CI: use the **[Castellan CLI](https://github.com/logfoxai/castellan-cli)** (`castellan watch`) so jobs wait until rollouts settle (or fail on rollback). The HTTP API is there when you need custom tooling.

## What it does

1. **Polls** a registry **tag** on an interval (or on demand via API / CLI).
2. Compares the tag’s current **digest** (`sha256:…`) to what is running.
3. **Deploys** when the digest changed — usually CI pushed a new build to the same tag — pull by digest, retag the rolling tag, then rolling `compose up`.
4. **Verifies** health via Docker compose healthchecks (or treats a running container as healthy when no healthcheck is defined).
5. **Rolls back** to the last known-good digest if a deploy fails.
6. **Observes** everything from an optional dashboard, the [Castellan CLI](https://github.com/logfoxai/castellan-cli), and RPC API — or run **headless** with no HTTP at all.

See [How it works](#how-it-works) for the runtime loop and [Tags and versions](#tags-and-versions) for the tag/digest model.

## Tags in one minute

Castellan watches **one tag per managed service** and redeploys when the **digest behind that tag** changes — not when you rename a tag string.

The tag is whatever is on each labeled container’s running image (`myorg/api:staging` → watches `staging`).

Typical CI flow: push `myorg/api-service:staging` on every merge, then `castellan watch api-service` so the job waits until Castellan rolls out that digest (or fails). Details: [Tags and versions](#tags-and-versions) and [Castellan CLI](#castellan-cli).

## HTTP surface

Castellan always runs polling and rollouts. HTTP is optional:

| Mode | Env | What you get |
|---|---|---|
| **Full** (default) | `CASTELLAN_API_ENABLED=true`, `CASTELLAN_DASHBOARD_ENABLED=true` | Dashboard at `/` + RPC on `/v1` |
| **API-only** | `CASTELLAN_DASHBOARD_ENABLED=false` | RPC on `/v1` only |
| **Headless** | `CASTELLAN_API_ENABLED=false` | No HTTP, no auth token |

Details: [Operating modes](#operating-modes).

## Registries

Amazon **ECR**, **Docker Hub**, **GHCR**, and other **OCI Distribution v2** hosts. Castellan uses the **host Docker daemon** for registry auth — run `docker login` (or ECR login) on the host before polling private images. Details: [Supported registries](#supported-registries).

## Try it

**Image:** `ghcr.io/logfoxai/castellan:latest` — [GHCR package](https://github.com/logfoxai/castellan/pkgs/container/castellan). No npm package.

Replacing Watchtower? See [Migrating from Watchtower](#migrating-from-watchtower).

```yaml
name: mystack

services:
  castellan:
    image: ghcr.io/logfoxai/castellan:latest
    restart: unless-stopped
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      # Host docker login creds — needed for private registries
      - /root/.docker:/root/.docker:ro
      - ./docker-compose.yml:/app/docker-compose.yml:ro
      - ./castellan-state:/app/state
    environment:
      CASTELLAN_COMPOSE_FILE: /app/docker-compose.yml
      # Required if this host has more than one compose project
      CASTELLAN_COMPOSE_PROJECT: mystack
    networks: [backend]

  my-service:
    image: myorg/my-service:staging
    labels:
      ai.logfox.castellan.autoupdate: "true"
    healthcheck: ...
    networks: [backend]
```

Full example: [examples/docker-compose.yml](examples/docker-compose.yml)

## Go deeper

| Topic | Section |
|---|---|
| Label discovery | [Label discovery](#label-discovery) |
| Env vars & `env_file:` | [Configuration reference](#configuration-reference) |
| Migrating from Watchtower | [Migrating from Watchtower](#migrating-from-watchtower) |
| Tags, digests, CI | [Tags and versions](#tags-and-versions) |
| Castellan CLI (CI / automation) | [Castellan CLI](#castellan-cli) |
| Headless / API-only | [Operating modes](#operating-modes) |
| RPC methods | [API](#api) |
| Dashboard UI | [Dashboard](#dashboard) |
| Auth & network security | [Security](#security) |
| vs Watchtower, WatchWarden, … | [docs/comparisons.md](docs/comparisons.md) |

# Label discovery

Castellan scans running containers for an **opt-in autoupdate label**:

| Label | Match rule |
|---|---|
| **`ai.logfox.castellan.autoupdate`** | Label present (any value). Set to `false` to opt out. |

```yaml
labels:
  ai.logfox.castellan.autoupdate: "true"
```

For each labeled container Castellan builds a managed service from:

- **Compose service name** — `com.docker.compose.service` label
- **Registry / repository / tag** — parsed from the container’s current `Image` ref
- **Optional group name** — `ai.logfox.castellan.group` when multiple replicas share one logical name (see below)

Discovery runs **at startup and on every registry check**. New labeled containers are picked up automatically; unlabeled or removed containers drop off the managed set.

### Rolling replicas

When multiple compose services share the same image ref, Castellan restarts them one at a time. By default the logical service name is the **repository** (e.g. `api-1` + `api-2` → `myorg/api-service`). Set the same **`ai.logfox.castellan.group`** on each replica to override (e.g. `group: api`).

The logical name is identity. Changing or adding `group` registers a new managed unit (deployment history and poll settings under the old name are not migrated). Prefer setting `group` before the first deploy.

This matches Watchtower’s **`--label-enable`** model — only labeled services are updated. Castellan does **not** mirror Watchtower’s default watch-all mode.

# Migrating from Watchtower

[Watchtower](https://github.com/containrrr/watchtower) is **archived and no longer in development** upstream. Community forks exist, but Castellan targets compose hosts that want a safety net (health wait, rollback, deployment history) in one lightweight sidecar.

## Compose swap

Remove the `watchtower` service and add `castellan`:

```yaml
name: mystack

services:
  castellan:
    image: ghcr.io/logfoxai/castellan:latest
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      # Host docker login creds — needed for private registries
      - /root/.docker:/root/.docker:ro
      - ./docker-compose.yml:/app/docker-compose.yml:ro
      - ./castellan-state:/app/state
    environment:
      CASTELLAN_COMPOSE_FILE: /app/docker-compose.yml
      CASTELLAN_COMPOSE_PROJECT: mystack
```

## Label change (required)

Replace on each service you want managed:

```yaml
# Before (Watchtower)
labels:
  com.centurylinklabs.watchtower.enable: "true"

# After (Castellan)
labels:
  ai.logfox.castellan.autoupdate: "true"
```

Legacy Watchtower labels are **not** supported.

## Behavioral differences

- **Opt-in labels only** — same idea as `watchtower --label-enable`; not default watch-all / `enable=false` opt-out mode.
- **Safety net** — health wait before proceeding, automatic rollback, per-digest reject, deployments history.
- **Private registry creds** — `docker login` on the host (same creds used for image pull and `docker manifest inspect`). For ECR, refresh login periodically (e.g. cron with `aws ecr get-login-password`).
- **Optional `ai.logfox.castellan.group`** — keep a short logical name when rolling replicas share one image.

Feature matrix vs WatchWarden and others: [docs/comparisons.md](docs/comparisons.md).

# Tags and versions

Each managed service watches **exactly one registry tag**. Deployments fire when the **digest** at that tag changes, not when the tag string changes.

| Concept | Meaning |
|---|---|
| **Tag** | Registry label to poll — e.g. `staging`, `production`, `latest`, `v1.2.3` |
| **Digest** | Immutable `sha256:…` content hash of the image currently at that tag |
| **Deploy trigger** | Tag now points at a different digest (CI pushed a new build to the same tag) |

The tag is inferred from each labeled container’s image ref — e.g. `ghcr.io/myorg/api:staging` watches `staging` on `ghcr.io/myorg/api`.

The dashboard shows **`repository:tag`** at a glance (e.g. `api-service:staging`); expand **Image details** for full registry path and digests.

### CI and rolling tags

Many teams publish environment tags from CI — push `myorg/api-service:staging` on every merge to main. Castellan watches that tag and redeploys when the digest changes.

After CI pushes the image, use the **[Castellan CLI](https://github.com/logfoxai/castellan-cli)** so the job asks Castellan to check now **and** waits until the rollout settles (fails the job on rollback):

```yaml
- run: |
    npm install -g castellan-cli
    castellan watch api-service
  env:
    CASTELLAN_URL: http://castellan.example:8443
    CASTELLAN_AUTH_TOKEN: ${{ secrets.CASTELLAN_AUTH_TOKEN }}
```

Set `CASTELLAN_POLL_ENABLED=false` if you only want CI-triggered deploys (no periodic polling). Full CLI docs: [Castellan CLI](#castellan-cli).

### Choosing tags

- **Environment tags** (`staging`, `production`) — one rolling tag per environment; CI retags on each deploy.
- **Version tags** (`v1.2.3`) — pin a host to a release; change the running image tag on the compose service to promote.
- **`latest`** — fine for dev; risky in production unless you accept surprise updates.

Each labeled service watches **one tag** (from its running image). To track multiple tags for the same repository, run separate compose services with different image tags.

# Operating modes

Castellan always runs registry polling and compose rollouts. HTTP is optional:

| Mode | Env | HTTP | Use when |
|---|---|---|---|
| **Full** (default) | `CASTELLAN_API_ENABLED=true`, `CASTELLAN_DASHBOARD_ENABLED=true` | Dashboard at `/` + RPC on `/v1` | Day-to-day ops with browser UI and automation |
| **API-only** | `CASTELLAN_API_ENABLED=true`, `CASTELLAN_DASHBOARD_ENABLED=false` | RPC on `/v1` only | [Castellan CLI](https://github.com/logfoxai/castellan-cli) / custom scripts — no browser UI |
| **Headless** | `CASTELLAN_API_ENABLED=false` | None | Zero HTTP surface; polling and rollouts only |

`CASTELLAN_DASHBOARD_ENABLED` is ignored when `CASTELLAN_API_ENABLED=false`. In headless mode no port is bound, no auth token is generated, and state is still persisted to disk.

```yaml
environment:
  CASTELLAN_API_ENABLED: "false"
```

```yaml
environment:
  CASTELLAN_API_ENABLED: "true"
  CASTELLAN_DASHBOARD_ENABLED: "false"
  CASTELLAN_AUTH_TOKEN: your-secret
```

More context under [Headless & API-only setup](#headless--api-only-setup) in Security.

# Supported registries

Castellan polls registries with **`docker manifest inspect`** and deploys by **pulling `@digest`**, retagging the rolling tag, then **`docker compose up`**. Registry auth comes from the host Docker config (see below).

| Registry | Host in image ref | Authentication on the host |
|---|---|---|
| **Amazon ECR** | `{account}.dkr.ecr.{region}.amazonaws.com` | `aws ecr get-login-password \| docker login …` (refresh before token expiry, ~12h) |
| **Docker Hub** | `docker.io` | `docker login` for private repos; public images need no login |
| **GitHub Container Registry** | `ghcr.io` | `docker login ghcr.io` for private repos |
| **Other OCI Distribution v2** | any host | `docker login <registry>` |

### Private registry credentials

Run **`docker login`** on the host (or your platform’s ECR login script). Castellan needs the Docker socket plus a **read-only mount of the host Docker config directory** so `docker manifest inspect` (and pulls) use the same credentials:

```yaml
castellan:
  volumes:
    - /var/run/docker.sock:/var/run/docker.sock
    # Host docker login creds — needed for private registries
    - /root/.docker:/root/.docker:ro
```

On non-root hosts, mount `${HOME}/.docker` instead of `/root/.docker`.

For **ECR**, tokens expire. Schedule periodic login on the host, for example:

```bash
aws ecr get-login-password --region us-east-2 \
  | docker login --username AWS --password-stdin 123456789.dkr.ecr.us-east-2.amazonaws.com
```

Public images on Docker Hub or GHCR work without login.

# Configuration reference

Castellan has **no application config file** and the sidecar itself takes **no process flags**. Global settings are read from **`process.env`** at startup (`CASTELLAN_*` variables). Managed services are discovered from **compose labels** on running containers.

Mount a **state volume** (`./castellan-state:/app/state`). On first start, if you omit `CASTELLAN_AUTH_TOKEN`, Castellan writes a random API secret to `auth-token` in that directory — use it with the [Castellan CLI](https://github.com/logfoxai/castellan-cli) or API clients; the dashboard sets a session cookie automatically (no login form).

Open the dashboard at `http://castellan:3003/` (or map a host port).

## How to set environment variables

Castellan does not load a `.env` file itself. Use any standard way to populate the container (or shell) environment:

| Method | When |
|---|---|
| Compose `environment:` | Typical — inline vars on the `castellan` service (see [Try it](#try-it)) |
| Compose [`env_file:`](https://docs.docker.com/compose/compose-file/#env_file) | Many vars — Docker injects the file into the container before Castellan starts |
| `docker run --env-file …` | Bare container, no compose wrapper |
| Shell exports | Local dev — `CASTELLAN_COMPOSE_FILE=./compose.yml npm run dev` |

Example with Compose `env_file:` (Docker built-in, not a Castellan feature):

```yaml
services:
  castellan:
    image: ghcr.io/logfoxai/castellan:latest
    env_file:
      - ./castellan.env
    environment:
      CASTELLAN_COMPOSE_FILE: /app/docker-compose.yml
```

`castellan.env` holds `CASTELLAN_*` lines only. Explicit `environment:` entries override `env_file:` on conflict.

### `CASTELLAN_COMPOSE_ENV_FILE` is not Castellan config

`CASTELLAN_COMPOSE_ENV_FILE` points at an env file passed to **`docker compose --env-file`** when Castellan runs `compose up`. Use it when your compose YAML uses variable substitution (e.g. `image: ${API_IMAGE}`) and those values live in a separate file.

That file configures **Compose rendering**, not Castellan’s own settings. Castellan’s settings are always `CASTELLAN_*` env vars (or defaults in code).

### Compose project (`CASTELLAN_COMPOSE_PROJECT`)

Castellan manages **one** compose project on the Docker host. `CASTELLAN_COMPOSE_PROJECT` is required if this host has more than one compose project. Set it to the project’s name — the same string as compose `name:`, `docker compose -p`, and the container label `com.docker.compose.project`.

If the env var is unset and the host has a single compose project (from container labels), Castellan uses that project. If there are multiple projects — or none yet — startup fails until you set `CASTELLAN_COMPOSE_PROJECT`.

Find the name on the host:

```bash
docker compose ls
# or
docker inspect <container> --format '{{index .Config.Labels "com.docker.compose.project"}}'
```

### Environment variables

| Env var | Default | Purpose |
|---|---|---|
| `CASTELLAN_COMPOSE_FILE` | `/app/docker-compose.yml` | Compose file for `compose up` |
| `CASTELLAN_COMPOSE_PROJECT` | *(see below)* | Compose project (`-p`) + container filter; required if the host has more than one project |
| `CASTELLAN_COMPOSE_ENV_FILE` | — | Optional `--env-file` for `docker compose up` |
| `CASTELLAN_POLL_ENABLED` | `true` | Periodic polling |
| `CASTELLAN_POLL_INTERVAL_MS` | `60000` | Poll interval |
| `CASTELLAN_POLL_JITTER_MS` | `5000` | Jitter |
| `CASTELLAN_ROLLBACK_HEALTH_TIMEOUT_MS` | `120000` | Health wait on deploy |
| `CASTELLAN_ROLLBACK_MAX_ATTEMPTS` | `1` | Auto-rollback retries |
| `CASTELLAN_API_ENABLED` | `true` | HTTP API |
| `CASTELLAN_DASHBOARD_ENABLED` | `true` | Dashboard at `/` |
| `CASTELLAN_API_PORT` | `3003` | Listen port (overridden by `PORT` when set) |
| `PORT` | — | Listen port; takes precedence over `CASTELLAN_API_PORT` (common PaaS convention) |
| `CASTELLAN_AUTH_TOKEN` | *(auto)* | API auth secret |
| `CASTELLAN_STATE` | `/app/state/state.json` | State file path |
| `DOCKER_SOCKET` | `/var/run/docker.sock` | Docker socket |

### Labels

| Label | Purpose |
|---|---|
| `ai.logfox.castellan.autoupdate` | Opt in to automatic updates (any value except `false`) |
| `ai.logfox.castellan.group` | Optional logical name when merging rolling replicas |

# Castellan CLI

For automation, prefer the official **[Castellan CLI](https://github.com/logfoxai/castellan-cli)** over raw HTTP. Day-to-day ops stay in the [dashboard](#dashboard); use the CLI when a script or CI job needs a hard gate.

```bash
npm install -g castellan-cli

export CASTELLAN_URL=http://castellan.example:8443
export CASTELLAN_AUTH_TOKEN=…

castellan watch api-service          # check registry + wait until settle (CI gate)
castellan status                     # one-shot snapshot
castellan check                      # kick a registry check; do not wait
```

`watch` asks Castellan to check now (unless `--no-force-check`), streams progress, and exits **0** only when watched services land on a new digest healthy — **1** on failure, rollback, or timeout.

Full reference: [logfoxai/castellan-cli](https://github.com/logfoxai/castellan-cli).

# API

When `CASTELLAN_API_ENABLED=true` (the default), Castellan exposes an internal HTTP API on port `3003`. Prefer the [Castellan CLI](#castellan-cli) for CI and common ops; use the API when building custom tooling.

- `GET /v1/health` — liveness (no auth).
- `POST /v1/<method>` — typed RPC (requires API auth when enabled). Request body is the method input (use `{}` when there are no parameters):
  - `status` — service states and current digests.
  - `forceCheck` — check registries immediately (what `castellan check` / the start of `castellan watch` call).
  - `pause` / `resume` — pause/resume polling.
  - `deploy` — deploy a specific digest (`{"service":"api","digest":"sha256:…"}`). Returns `{ok:true}` only when that digest is running afterward (rollback after a failed deploy is `{ok:false}`). Disables polling for that service until re-enabled when `ok` is true.
  - `reject` — mark a digest rejected and roll back if it is running (`{"service":"api","digest":"sha256:…"}`).
  - `setPollEnabled` — enable or disable automatic updates for one service (`{"service":"api","enabled":true}`).
  - `history` — recent events (all services).
  - `deployments` — per-service deployment history (`{"service":"api"}`).
  - `dockerContainers`, `dockerImages`, `dockerNetworks`, `dockerVolumes` — Docker inspection.
  - `dockerLogs` (`{"containerId":"…","tail":100}`), `dockerStats` (`{"containerId":"…"}`), `dockerInfo`, `dockerEvents` (`{"since":300}`) — logs and stats.

Example (custom tooling) — same auth the CLI uses:

```bash
curl -sS -X POST "$CASTELLAN_URL/v1/status" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $CASTELLAN_AUTH_TOKEN" \
  -d '{}'
```

See [Access & API auth](#access--api-auth). For headless or API-only deployments, see [Operating modes](#operating-modes).

# Dashboard

Served at `/` when `CASTELLAN_API_ENABLED` and `CASTELLAN_DASHBOARD_ENABLED` are both `true` (the default). Use this for day-to-day ops; use the [Castellan CLI](#castellan-cli) when CI or scripts need a settle gate.

- Live service status with watched **tag** and `repository:tag`; digests and **past deployments** in expandable details.
- **Deploy** and **Reject** actions per deployment digest (in the service manage dialog); per-service **Auto / Manual** badges.
- **Check now** and **Pause all / Resume all** controls.
- Docker container table with live CPU, memory, disk usage, state, and one-click log viewing.
- Deployment / rollback / failure history timeline.
- **No login screen** — open the URL on your private network (see [Security](#security)).
- Light and dark mode with system preference detection.

# How it works

1. Castellan loads **env settings** and discovers **opt-in autoupdate labels** (see [Label discovery](#label-discovery)).
2. On every poll interval it fetches the manifest for each managed image, with per-image TTL and global jitter.
3. When a digest changes, it pulls that digest, retags the rolling tag, and rolling-restarts the associated compose services (`compose up`).
4. It waits for Docker healthchecks to pass.
5. If health checks fail, it rolls back to the previous successful deployment and marks the failing digest as **rejected** (blocked from auto-deploy).
6. State is persisted atomically to disk (`deployments` history + event log) so restarts are safe.

> **No compose healthcheck?** Castellan treats a **running** container as healthy when Docker reports no health status (no `(healthy)` / `(unhealthy)` in `docker ps`). Add a `healthcheck:` block on managed services when you want deploy verification beyond “container is up”.

# Roadmap

Active plan: **[docs/roadmap.md](docs/roadmap.md)** — registry catalog, managed-service logs, stdio MCP, and API cleanup. Deploy mutations, deployment history, dashboard actions, and [castellan-cli](https://github.com/logfoxai/castellan-cli) are shipped.

Backlog (not scheduled): notifications, Prometheus metrics, minimum update age, crash-loop detection, image diff preview, multi-host.

Have an idea? Open an issue or discussion.

# Security

Castellan controls the Docker socket and can restart any container it manages. **Treat it as highly privileged infrastructure** — never expose it on the public internet.

## Access & API auth

**Castellan is not user login.** No passwords, no per-user accounts, no secret pasted into the dashboard UI.

| Layer | What it controls | How |
|---|---|---|
| **Network access** | Who can open the dashboard at all | VPN / Tailscale / internal DNS / not publishing port 3003 publicly |
| **API secret** | Who can call `POST /v1/*` (including the dashboard’s background requests) | A single shared key — not per-user identity |

### Dashboard (browser)

1. Open Castellan over your private network (e.g. `http://castellan.internal.example:8443/` on VPN).
2. Castellan serves the page and sets an **httpOnly session cookie** with the API secret.
3. The dashboard’s fetch calls send that cookie automatically.

### CLI and API clients

The **[Castellan CLI](https://github.com/logfoxai/castellan-cli)** is the default client for automation — it reads `CASTELLAN_URL` and `CASTELLAN_AUTH_TOKEN` (or `--url` / `--token`). Same secret the dashboard’s session cookie carries.

Custom scripts can call the API with a Bearer token (see [API](#api) for an example).

### Where the API secret comes from

1. **`CASTELLAN_AUTH_TOKEN` env var** (or value passed from compose env)
2. **`auth-token` file in the state directory**
3. **Auto-generated on first start** — written to `<state-dir>/auth-token` if nothing else is set.

**Production:** set a stable `CASTELLAN_AUTH_TOKEN` (or inject via your secrets manager) so restarts do not rotate the key.

```yaml
environment:
  CASTELLAN_AUTH_TOKEN: long-random-secret-from-secrets-manager
```

### What this is not

- **Not OAuth / SSO** — no sign-in, no audit trail per human user.
- **Not a substitute for network security** — the API secret is defense in depth on top of VPN-only access.

If you need per-user identity, put your IdP in front of Castellan at a reverse proxy. Castellan stays a single shared-secret ops tool.

### Headless & API-only setup

See [Operating modes](#operating-modes). Headless (`CASTELLAN_API_ENABLED=false`) skips HTTP entirely — check state via Docker logs and the on-disk state file.

## Keep it internal (recommended)

1. **Do not publish port 3003** to your public NIC.
2. **Reverse-proxy through an internal edge** (Caddy, nginx, Traefik) on your VPN interface.
3. **Use private DNS** — e.g. `http://castellan.internal.example:8443/` resolves only on your private network.

```caddyfile
{
    auto_https off
}

http://castellan.internal.example:8443 {
    bind {$TAILSCALE_IP}
    reverse_proxy 127.0.0.1:3003
}
```

## Other hardening

- Castellan needs a **read-write** Docker socket (pull, tag, compose up). Never expose that socket or Castellan’s port on the public internet.
- Run Castellan on an isolated Docker network.
- Rotate the API secret if leaked — update `CASTELLAN_AUTH_TOKEN` or delete `<state-dir>/auth-token` and restart.

# Built by the team behind [Logfox](https://logfox.ai)

We build observability and deployment tools we actually want to use. If you like Castellan, star the repo and tell your friends.

# More open-source tools from Logfox

Castellan is part of a family of MIT-licensed tools from [Logfox](https://logfox.ai). Same vibe: sharp CLIs, great TUIs, built for real ops work.

| Tool | What it does |
|---|---|
| **[open-prs](https://github.com/logfoxai/open-prs)** | Live TUI + CLI dashboard for every open PR in a GitHub org — CI status, deploy tracking, clickable links. |
| **[ecswatch](https://github.com/logfoxai/ecswatch)** | ECS service watcher with CI streaming, interactive TUI, and one-shot `inspect` snapshots. |
| **[castellan-cli](https://github.com/logfoxai/castellan-cli)** | Official Castellan CLI — default way to gate CI on rollouts (`watch` / `status` / `check`). |
| **[runtyp](https://github.com/logfoxai/runtyp)** | Zero-dependency runtime type validation for TypeScript and JavaScript. |

Most ship to npm; Castellan ships as a container image. All are released with [AutoRel](https://github.com/mhweiner/autorel).

# License

MIT — see [LICENSE](LICENSE).
