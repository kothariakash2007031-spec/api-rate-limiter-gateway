# API Rate Limiter & Usage Analytics Gateway

A small API gateway built with **Spring Boot**, **Spring Cloud Gateway**, **Redis** and **PostgreSQL**.
Clients call the gateway with an API key. The gateway checks the key, applies the client's plan limit
using a Redis counter, and only then forwards the request to the protected backend API.

## What it does

- Registers **clients** and **plans** (for example Free = 10 requests per minute).
- Generates **API keys**, stores only a **SHA-256 hash**, and supports **rotate** and **revoke**.
- A **gateway** (port 9090) rejects requests with a missing, invalid, expired or revoked key (**401**).
- A **fixed-window rate limiter** backed by Redis returns **429 Too Many Requests** when a client goes over its plan limit.
- Responses include `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `Retry-After` headers.
- Includes **THROTTLEX**, a React + TypeScript developer dashboard (`frontend/`, port 5173) for managing clients, plans, API keys, live service status, and testing real rate limits via the **API Playground**.

## Architecture

```
THROTTLEX Dashboard :5173  (React + TypeScript + Vite)
   - /backend/**  -> proxied to http://localhost:8080 (no CORS issues)
   - /gateway/**  -> proxied to http://localhost:9090 (API Playground)
        |
        v
Client (X-API-Key header)
        |
        v
Gateway  :9090  (Spring Cloud Gateway)
   1. ApiKeyAuthFilter  -> asks backend "is this key valid, which plan?"   -> 401 if not
   2. RateLimitFilter   -> INCR counter in Redis for this client/minute     -> 429 if over limit
   3. Route /api/**     -> forwards to the protected backend
        |
        v
Backend  :8080  (Spring Boot)  ->  PostgreSQL
   - /admin/**       management APIs (clients, plans, keys)
   - /internal/**    key validation used by the gateway
   - /api/**         sample protected API (users, products)

Redis :6379  -> short-lived rate-limit counters (auto-expire after 60 seconds)
```

## Tech stack

| Layer | Technology |
| --- | --- |
| Language | Java 25 |
| Backend | Spring Boot 4.1.1, Spring Web, Spring Data JPA, Validation |
| Gateway | Spring Cloud Gateway (WebFlux), Spring Data Reactive Redis |
| Database | PostgreSQL 17 |
| Rate-limit state | Redis 7 (run with Docker) |
| Frontend | React, TypeScript, Vite, Tailwind CSS, Recharts, Axios, Lucide React, React Router |
| Testing | THROTTLEX API Playground & Postman |

## Project structure

```
ratelimiter-backend/      Spring Boot app, port 8080
  controller/             REST endpoints (Health, SampleApi, AdminClient, AdminPlan, AdminApiKey, InternalKey)
  service/                Business rules (ClientService, PlanService, ApiKeyService)
  repository/             Spring Data JPA interfaces
  entity/                 Client, Plan, ApiKey (database tables)
  dto/                    Request / response objects
  security/               ApiKeyGenerator (random key + SHA-256 hash)

gateway-service/          Spring Cloud Gateway app, port 9090
  filter/                 ApiKeyAuthFilter, RateLimitFilter
  model/                  KeyInfo (what the backend returns for a valid key)

frontend/                 THROTTLEX Dashboard (React + TypeScript + Vite), port 5173
  src/pages/              Overview, Clients, Subscription Plans, API Keys, API Playground, Settings
  src/services/api.ts     Separate Axios clients for backend (:8080) and gateway (:9090)
  src/components/         AppLayout, reusable UI & shared components
  src/context/            ThemeContext (dark/light) & DemoStateContext (live session telemetry)
  vite.config.ts          Dev proxy (/backend -> :8080, /gateway -> :9090)

start.bat                 One-click launcher for Docker stack + frontend + browser
stop.bat                  Stops Docker Compose containers
```

## Database design

| Table | Columns |
| --- | --- |
| `clients` | id, name, email (unique), status, created_at, plan_id |
| `plans` | id, name (unique), requests_per_minute, daily_quota |
| `api_keys` | id, client_id, key_hash (unique), key_prefix, status, created_at, expires_at |

Tables are created automatically by Hibernate (`spring.jpa.hibernate.ddl-auto=update`, suitable for development only).

## Running it locally

### Option 1: One-click full stack (Docker Compose + Frontend)

**Prerequisites:** Docker Desktop, Node.js 18+.

1. Start Docker Desktop.
2. Double-click **`start.bat`** (or run `.\start.bat` from PowerShell).
   - Starts PostgreSQL (`5433`), Redis, backend (`:8080`), and gateway (`:9090`) via `docker compose up -d --build`.
   - Installs `frontend/node_modules` automatically if missing.
   - Starts the THROTTLEX dashboard (`http://localhost:5173`) and opens it in your browser.
3. To stop the Docker services, run **`stop.bat`** (or `docker compose down`). Close the `THROTTLEX Frontend` terminal window to stop the UI.

### Option 2: Manual / Local Java setup

**Prerequisites:** Java 17+ (tested on 25), PostgreSQL, Docker Desktop (or Redis/Memurai), Node.js 18+.

1. **Create the database** in pgAdmin or psql:
   ```sql
   CREATE DATABASE ratelimiter_db;
   ```
2. **Start Redis:**
   ```
   docker run -d --name redis -p 6379:6379 redis:7
   docker exec -it redis redis-cli ping      # expect PONG
   ```
   After a reboot, start it again with `docker start redis`.
3. **Configure the backend** (`ratelimiter-backend/src/main/resources/application.properties`):
   ```properties
   server.port=8080
   spring.datasource.url=jdbc:postgresql://localhost:5432/ratelimiter_db
   spring.datasource.username=postgres
   spring.datasource.password=YOUR_PASSWORD
   spring.jpa.hibernate.ddl-auto=update
   spring.data.redis.host=localhost
   spring.data.redis.port=6379
   ```
4. **Configure the gateway** (`gateway-service/src/main/resources/application.properties`):
   ```properties
   server.port=9090
   spring.cloud.gateway.server.webflux.routes[0].id=sample-backend
   spring.cloud.gateway.server.webflux.routes[0].uri=http://localhost:8080
   spring.cloud.gateway.server.webflux.routes[0].predicates[0]=Path=/api/**
   backend.base-url=http://localhost:8080
   spring.data.redis.host=localhost
   spring.data.redis.port=6379
   ```
5. **Run the backend first**, then the gateway (main class of each project or `.\mvnw.cmd spring-boot:run`).
6. **Run the frontend dashboard:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`.

## THROTTLEX Dashboard & Live Demo Flow

| Page | Purpose |
| --- | --- |
| **Overview** | Live connectivity probes (`:8080`, `:9090`, inferred Redis status), live client/key/plan counts, **live Recharts traffic chart** (200 / 401 / 429 in 10s buckets from session Playground requests) and **plan distribution chart** from `/admin/plans` & `/admin/clients`. |
| **Clients** | List/search clients, register new clients, inspect details, assign plans, and view/generate associated keys. |
| **Subscription Plans** | View/create plans (`requestsPerMinute` enforced by Redis; `dailyQuota` stored in PostgreSQL) and assign them to clients. |
| **API Keys** | Generate keys with configurable expiry, copy one-time secrets, rotate keys, and revoke keys. |
| **API Playground** | Send live `GET`/`POST`/`PUT`/`DELETE` requests through `:9090`, auto-fill the latest generated key, trigger **Send 5× Burst**, and inspect `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `Retry-After`, status codes (`200`/`401`/`429`), headers, body, and duration. |
| **Settings** | Backend/gateway connection info, connectivity check, and Dark/Light theme toggle. |

**Quick Demo Sequence:**
1. Open `http://localhost:5173` → **Overview** confirms backend & gateway are **UP**.
2. Create a plan (e.g. `DemoVerify`, `3 req/min`) in **Subscription Plans**.
3. Register a client in **Clients** and assign the plan.
4. Generate an API key and click **Open in API Playground**.
5. Send with a blank key → **401 `Missing API key`**.
6. Use the generated key and click **Send Request** / **Send 5× Burst** → watch `X-RateLimit-Remaining` count down to `0` and trigger **429 `Rate limit exceeded`** with `Retry-After`.
7. Return to **Overview** to see the live traffic chart and recent API activity update immediately.

## API endpoints

### Backend (port 8080)

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/admin/clients` | Register client |
| GET | `/admin/clients`, `/admin/clients/{id}` | List / inspect clients |
| PUT | `/admin/clients/{id}/plan/{planId}` | Assign a plan to a client |
| POST | `/admin/plans` | Create plan |
| GET | `/admin/plans` | List plans |
| POST | `/admin/clients/{id}/keys` | Generate API key (shown once) |
| GET | `/admin/clients/{id}/keys` | List keys (prefix and status only) |
| POST | `/admin/keys/{id}/rotate` | Rotate key (old key revoked) |
| DELETE | `/admin/keys/{id}` | Revoke key |
| POST | `/internal/keys/validate` | Used by the gateway to validate a key |
| GET | `/api/users`, `/api/products` | Sample protected API |

### Gateway (port 9090)

| Method | Endpoint | Result |
| --- | --- | --- |
| GET | `/api/**` without `X-API-Key` | 401 `Missing API key` |
| GET | `/api/**` with a bad or revoked key | 401 `Invalid or revoked API key` |
| GET | `/api/**` with a valid key, under the limit | 200 plus `X-RateLimit-*` headers |
| GET | `/api/**` with a valid key, over the limit | 429 plus `Retry-After` |

## How it works

### API key security
- A key looks like `rl_` followed by 32 random bytes (from `SecureRandom`, URL-safe Base64).
- Only the **SHA-256 hash** is stored in PostgreSQL. The full key is returned once, at creation or rotation.
- A short `key_prefix` is kept so keys can be recognised in a list without exposing them.
- Keys have an expiry (90 days by default) and a status: `ACTIVE` or `REVOKED`.

### Fixed-window rate limiting
- Redis key: `rl:{clientId}:{minuteNumber}`, where `minuteNumber = currentEpochSeconds / 60`.
- Each request runs `INCR` on that key, which is atomic in Redis, so simultaneous requests get different counts.
- The first request in a window sets a 60-second expiry, so old counters delete themselves.
- If the count is above the plan's `requests_per_minute`, the gateway returns 429 with `Retry-After` set to the seconds left in the window.
- The limit is **per client**, so all keys belonging to one client share one counter.

## Test results (Postman)

| Test | Result |
| --- | --- |
| `GET /health` | 200 `{"status":"UP"}` |
| Create client, duplicate email, invalid body | 201, 409, 400 |
| Create plans, duplicate plan name | 201, 409 |
| Create, list, rotate, revoke key | 201, 200, 200, 204 |
| Gateway, no key | 401 `Missing API key` |
| Gateway, fake key | 401 `Invalid or revoked API key` |
| Gateway, valid key | 200, `X-RateLimit-Limit: 10`, `X-RateLimit-Remaining` counting down |
| Gateway, 11th request in a minute | 429 `Rate limit exceeded`, `Retry-After` header |
| After the window passes | 200 again, `Remaining` back to 9 |

## Known limitations and future work

- **Admin and internal endpoints are not authenticated yet.** `/admin/**` and `/internal/**` must be protected (Spring Security or network rules) before any real deployment.
- Only the **fixed-window** algorithm is implemented. It can allow a burst of up to twice the limit around a window boundary. Sliding window and token bucket would fix this.
- `daily_quota` is stored in the plan but **not enforced yet**.
- Historical requests are **not persisted** in the backend yet; the Overview traffic chart plots live session requests captured from the API Playground (no fake/demo data).
- There is no Redis-specific health endpoint yet; the Overview panel infers Redis is active once the gateway returns `X-RateLimit-*` headers.
- CORS is not configured on the Spring Boot services; local development uses the Vite dev proxy (`/backend` → `:8080`, `/gateway` → `:9090`).
- If **Redis is down**, the gateway currently returns an error instead of deliberately allowing or blocking traffic (a fail-open vs fail-closed decision).
- `INCR` and `EXPIRE` are separate commands. A Lua script would make them one atomic step.
- The gateway calls the backend to validate a key on every request. A short-lived cache would reduce that load.
- No IP-based limiting for requests that carry no valid key.
- Validation error responses are bare (status only). Standardised error bodies are still to do.
- Docker Compose packaging, automated tests, and load testing are not done yet.
- `ddl-auto=update` is for development only.

## Security notes

- Never commit your real database password or real API keys to GitHub. Use placeholders in `application.properties` before pushing.
