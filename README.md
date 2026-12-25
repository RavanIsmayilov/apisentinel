# APISentinel

APISentinel is an async API uptime, performance, and incident-monitoring platform. You register the HTTP endpoints you care about, tell it what a "healthy" response looks like, and it checks them on a schedule, tracks uptime and latency over time, opens/resolves incidents automatically, and pings a webhook whenever something changes state.

Think of it as a small, self-hosted alternative to the hosted uptime-monitoring SaaS tools, minus the monthly bill and the vendor lock-in. No Redis, no Celery, no external broker — just Postgres and asyncio.

![The overview: a monitor that is down, its response time and 24 hours of uptime for every monitor](docs/app.png)

**Live demo:** https://apisentinel-blush.vercel.app. It runs a sample company in your browser, without a server.

## What it does

- Multi-workspace accounts with role-based access (Owner, Admin, Editor, Viewer)
- HTTP monitors (GET/HEAD/POST) with header, body, status, latency, substring, and JSON-path checks
- An async scheduling engine with bounded concurrency, retries, and no overlapping checks per monitor
- A proper monitor state machine (Unknown, Up, Degraded, Down, Paused, Maintenance)
- Incidents that open and resolve themselves, plus a timeline, acknowledgement, and reopening if something breaks again after being marked resolved
- One-off and recurring (weekly, UTC) maintenance windows
- Outbound webhooks, signed with HMAC-SHA256, retried with backoff, deduplicated via idempotency keys
- Uptime / latency percentile / incident stats, exportable as CSV
- An SSRF-hardened HTTP client (this took the longest to get right — more below)
- Structured audit logging
- A web app for all of it, from the 24-hour uptime bars to the incident timeline, on a desktop or a phone

## How it's put together

```mermaid
flowchart LR
    Client[API Client] --> API[FastAPI app\n/api/v1]
    API --> Auth[auth service]
    API --> Services[domain services]
    Services --> Repos[repositories]
    Repos --> DB[(PostgreSQL)]
    Scheduler[Monitor scheduler] --> Processor[Check processor]
    Processor --> Executor[Check executor]
    Executor --> SSRF[SSRF guard + pinned HTTP client]
    SSRF --> Targets[(User-configured targets)]
    Processor --> Repos
    Processor --> Dispatcher[Webhook dispatcher]
    Dispatcher --> SSRF
    AdvisoryLock[pg_try_advisory_lock] -.elects.-> Scheduler
```

### Where things live

```
frontend/         React web app
src/apisentinel/
  api/            FastAPI routers, dependencies, middleware
  auth/           authentication service and role checks
  domain/         state machine, assertion evaluator, maintenance evaluator
  models/         SQLAlchemy ORM models
  schemas/        Pydantic request/response schemas
  repositories/   workspace-scoped data access
  services/       application services (workspace, monitor, maintenance, notification, audit)
  monitoring/     scheduler, check executor, pinned HTTP client, check processor
  incidents/      incident manager and timeline events
  notifications/  webhook dispatcher and HMAC signing
  statistics/     statistics calculator and CSV export
  security/       passwords, JWT, encryption, SSRF guard, rate limiting
  config/         environment-based settings
  database/       async engine/session, advisory lock
  common/         enums, errors, pagination, time helpers
alembic/          database migrations
examples/         example API payloads
```

## Monitor lifecycle

```mermaid
stateDiagram-v2
    [*] --> Unknown
    Unknown --> Up: successful check
    Up --> Degraded: slow check (informational)
    Degraded --> Up: check within threshold
    Up --> Down: confirmation threshold reached
    Degraded --> Down: confirmation threshold reached
    Down --> Up: recovery threshold reached
    Up --> Paused: monitor disabled
    Down --> Paused: monitor disabled
    Paused --> Unknown: monitor enabled
    Up --> Maintenance: active maintenance window
    Down --> Maintenance: active maintenance window
    Maintenance --> Unknown: maintenance ends
```

A quick note on "Degraded": it's per-check and purely informational. It never opens an incident and doesn't need confirmation — its only job is to tell you something is slow. Only "Down" is confirmation-gated and actually triggers an incident. And checks that happen during an active maintenance window still get recorded, they just never open an incident or fire a downtime notification.

## Incident state flow

```mermaid
stateDiagram-v2
    [*] --> Open: monitor confirmed down
    Open --> Acknowledged: manual acknowledgement
    Acknowledged --> Resolved: manual resolution
    Open --> Resolved: automatic resolution on confirmed recovery
    Resolved --> Open: failure returns after manual resolution
```

## How the async monitoring works

Every enabled monitor gets its own `asyncio` loop task. That task re-reads the monitor's config before each check, runs the check, and sleeps for the configured interval before looping again. A few things fall out of that design pretty naturally:

- A monitor can never overlap with itself — the task always finishes (or fails) a check before it goes back to sleep
- No busy-waiting, it's `asyncio.sleep` the whole way
- Total concurrent HTTP checks across every monitor is capped by an `asyncio.Semaphore` sized from `MONITORING_MAX_CONCURRENCY`
- Failed checks retry with a configurable delay before a final result gets written
- One monitor blowing up doesn't take down the others — each loop iteration catches and logs its own exceptions
- Editing a monitor just gets picked up on the next loop iteration (it re-fetches the row each time); deleting one cancels its task immediately

### Keeping only one scheduler alive across workers

Redis is deliberately not part of this stack, but Uvicorn can still run with several worker processes. If each worker ran its own monitoring loop independently, every monitor would get checked once *per worker* — duplicate checks, duplicate incidents, duplicate webhook spam. Not great.

Instead, on startup each worker tries to grab a PostgreSQL advisory lock (`pg_try_advisory_lock`) on a dedicated long-lived connection. Whoever gets it becomes "the" scheduler for as long as the process lives, and releases it (`pg_advisory_unlock`) on shutdown. Every other worker just serves API requests normally and skips starting the monitoring loop entirely.

**Practical upshot:** if you run more than one Uvicorn worker, only one of them is actually doing the checking — the rest are just API servers, and that's by design, not a bug.

## SSRF protection

Since monitors and webhooks both point at URLs the user supplies, every outbound request — check or webhook — goes through `SsrfGuard` and a `PinnedHttpClient`. The rules:

- Only `http`/`https` schemes, and no embedded credentials in the URL
- Hostnames get resolved and every resolved address is checked against loopback, private, link-local, multicast, reserved, and unspecified ranges (this can be turned off, but only through the explicit `SSRF_ALLOW_PRIVATE_NETWORKS` flag, which is off by default on purpose)
- Destination ports go through an allowlist (`SSRF_ALLOWED_PORTS`)
- Redirects are off by default per monitor and capped by `SSRF_MAX_REDIRECTS` if you turn them on
- Response size is capped (`HTTP_MAX_RESPONSE_BYTES`), and so is request body size (`HTTP_MAX_REQUEST_BODY_BYTES`)
- Known cloud metadata hostnames are blocked outright

### The DNS-rebinding bit

Here's the thing that's easy to get wrong with SSRF protection: if you resolve and validate a hostname, and then just let the HTTP client connect using that same hostname, you haven't actually protected anything. An attacker with control over their own DNS and a very short TTL can hand back a safe IP when you check it, then swap in `127.0.0.1` or a private address by the time the connection is actually opened a few milliseconds later. Classic TOCTOU.

The fix is to pin the connection to the exact IP you already validated — resolve once, validate that address, then connect straight to that literal IP (using HTTPX's support for dialing a specific socket address) while still sending the original hostname as the `Host` header and TLS SNI value, so certificate validation and virtual hosting still work correctly. This whole resolve-validate-pin dance happens independently for every retry and every redirect hop, so there's never a gap between "the address we checked" and "the address we actually talk to."

## The web app

React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Router and Query, and Base UI. The Docker image builds it and the API serves it at `/`, so `scripts/lab.sh up` gives you the whole product at http://localhost:8000. Outside Docker, set `FRONTEND_DIR` to the folder with the build.

```bash
cd frontend
npm ci
npm run dev         # http://localhost:5173, sends /api to http://localhost:8000
npm run check       # lint and format
npm test
npm run e2e         # needs the lab, or another APISentinel at BASE_URL
npm run build:demo  # the version without a server, in dist/
```

`src/features` has one folder for each part of the product, `src/shared` has the API client and the UI kit, and `src/demo` answers the API calls in the demo version.

## Auth and workspace roles

- Registration/login use Argon2 for password hashing, and return a short-lived JWT access token plus a rotating refresh token
- Refresh tokens are hashed before they touch the database, rotated on every use, and revoked on logout
- Failed logins return a generic error message on purpose — no hints about which half of the credential pair was wrong
- Roles are a strict ladder: **Owner** > **Admin** > **Editor** > **Viewer**
  - Owner — runs the workspace, members, ownership transfer
  - Admin — members, monitors, incidents, notification channels
  - Editor — monitors and incidents
  - Viewer — read-only
- Every query that touches workspace-owned data is scoped by `workspace_id` at the repository layer, so there's no accidental cross-workspace leakage

## Getting the database set up

1. Create a Postgres database/user matching whatever you put in `DATABASE_URL`
2. Copy `.env.example` to `.env` and fill in real values
3. Run the migrations (below)
4. Optionally throw in some fake dev data: `apisentinel seed` — this never runs on its own, you have to ask for it

## Environment variables

Full list is in `.env.example`. The ones worth calling out:

| Variable | What it's for |
|---|---|
| `DATABASE_URL` | asyncpg Postgres connection string |
| `METRICS_PORT` | port for the Prometheus metrics; 0 (the default) turns them off |
| `JWT_SECRET_KEY` | signs the JWTs (there's a strength check in production) |
| `ENCRYPTION_KEY` | Fernet key, encrypts monitor headers and webhook secrets at rest |
| `SSRF_ALLOW_PRIVATE_NETWORKS` | off by default — flip only if you actually need to monitor internal services |
| `MONITORING_MAX_CONCURRENCY` | how many checks can run at once, globally |
| `RATE_LIMIT_AUTH_PER_MINUTE` / `RATE_LIMIT_CHECK_PER_MINUTE` | in-memory rate limits |

## Migrations

```
alembic upgrade head
alembic downgrade -1
alembic revision -m "description"
```

## Running it

```
apisentinel serve
# or
python -m apisentinel serve
# or just uvicorn directly
uvicorn apisentinel.app:app --host 0.0.0.0 --port 8000
```

On startup: validate config, connect to Postgres, spin up the pinned HTTP client, try for the scheduler advisory lock, and only start the monitor scheduler if that lock was actually won. On shutdown: stop scheduling new checks, let in-flight ones finish (or cancel cleanly), close the HTTP client, release the advisory lock if held, and tear down the database engine. All of it runs through FastAPI's lifespan context manager, not the old startup/shutdown decorators.

## Running it with monitoring

The lab starts the app with PostgreSQL, Prometheus, Alertmanager and Grafana. It needs Docker, OpenSSL and Python 3.

```bash
scripts/lab.sh up      # create random secrets in .env.lab, migrate, start
scripts/lab.sh smoke   # break an endpoint and follow the alert until it is resolved
scripts/lab.sh break   # or do it by hand and watch Grafana; "fix" ends the outage
scripts/lab.sh down
```

| Service | Address |
|---|---|
| API | http://localhost:8000/docs |
| Grafana dashboard | http://localhost:3001 |
| Prometheus | http://localhost:9090 |
| Alertmanager | http://localhost:9093 |

The app serves its metrics on `METRICS_PORT`, apart from the API, so they are never public. The
[alert rules](deploy/prometheus/alerts.yml) have unit tests (`scripts/test_alerts.sh`), and each alert links to
its section in the [incident guide](docs/incidents.md).

## A quick tour of the API

Register and log in:

```
curl -X POST localhost:8000/api/v1/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"demo@apisentinel.dev","password":"DevPassword123!","full_name":"Demo User"}'

curl -X POST localhost:8000/api/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"demo@apisentinel.dev","password":"DevPassword123!"}'
```

Create a monitor (there's a full example in `examples/monitor_create.json`):

```
curl -X POST localhost:8000/api/v1/workspaces/<workspace_id>/monitors \
  -H "Authorization: Bearer <access_token>" -H 'Content-Type: application/json' \
  -d @examples/monitor_create.json
```

## Verifying webhook signatures

Every delivery carries an `X-APISentinel-Signature` header shaped like `sha256=<hex-hmac>` — that's `HMAC-SHA256(channel_secret, json_body_bytes)`. Sample payload is in `examples/webhook_payload.json`. On the receiving side:

```python
import hashlib, hmac

def verify(secret: str, body: bytes, signature_header: str) -> bool:
    expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature_header)
```

There's also an `X-APISentinel-Idempotency-Key` header on every delivery, so if a retry lands twice on your end you can safely dedupe it.

## What the stats actually mean

- **Uptime %** — successful checks divided by total checks, with anything recorded during an active maintenance window excluded from both sides
- **P50/P95/P99** — nearest-rank percentiles of check duration, in milliseconds
- **MTTA (mean time to acknowledge)** — average of `acknowledged_at - opened_at` across incidents in the range
- **MTTR (mean time to recovery)** — average of `resolved_at - opened_at` across incidents in the range
- Ranges: last hour, last 24h, last 7 days, last 30 days, or your own UTC `start`/`end`

## If you run more than one worker

- **The scheduler lock** — only one worker ever runs checks, as covered above; every worker still handles API traffic fine. If that worker stops, another one takes over within 10 seconds
- **Rate limiting** — the auth and manual-check limiters live in process memory, per worker. That's fine on a single worker, but the moment you scale to several, the effective limit gets looser since each worker is counting independently. That's a known tradeoff of skipping Redis, not something I plan to silently paper over — if you need a hard global limit across workers, you'd need to add a shared store yourself.

## Why it's built this way

- No Redis/Celery/external broker — the advisory lock does the one job I'd otherwise need a broker for
- Everything is UTC, full stop. Recurring maintenance windows are defined by weekday number + UTC time-of-day + duration rather than a fixed timestamp, specifically to avoid the "which occurrence does this belong to" ambiguity you'd get otherwise
- JSON-path assertions use a small hand-rolled dotted/bracket resolver instead of pulling in a dependency for it — the syntax I actually need is narrow enough that it wasn't worth it
- Response bodies are never stored in full, only size/status/a truncated failure message — no reason to hoard that data

## Known limitations

- Both the rate limiter and the scheduler's "only one active worker" guarantee assume a single active worker process, as noted above
- UTC-only, no per-workspace timezones — that's intentional, not a TODO
- Webhook delivery history doesn't keep raw response bodies around
