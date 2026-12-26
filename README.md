# Atheris Reg — Banking Supervision & Regulatory Intelligence Platform

Full-stack banking supervision platform built with **Spring Boot 4.1 (Java 21)** and **React 19 + TypeScript 7 + Vite 8**.

## Architecture

- **`backend/`** — Spring Boot REST API (`/api/v1/**`), Flyway migrations (`V1`–`V21` + dev-only seeds), JWT 15-min access + 14-day rotating refresh tokens, TOTP MFA enrolment & replay protection, 17-role RBAC (`SupervisoryAction`), maker-checker workflow guards, optimistic locking, and PostgreSQL/H2 support.
- **`frontend/`** — React 19 SPA with Tailwind CSS v4, TanStack Query, TanStack Table, Zod DTO validation, central service registry (`src/services/registry.ts`), and separate Regulator (`/app/*`) and Institution Portal (`/portal/*`) shells.

## Quick Start (Docker Compose)

Runs PostgreSQL 16, Mailpit (SMTP UI on `:8025`), the Spring Boot backend (`:8080`), and the nginx-served frontend (`:8088`):

```bash
docker compose up --build
```

Open `http://localhost:8088` (regulator sign-in) or `http://localhost:8088/portal/login` (institution portal).

## Local Development (Without Docker)

### Backend (`dev` profile — H2 in PostgreSQL mode + dev seed personas)

```bash
cd backend
SPRING_PROFILES_ACTIVE=dev ./mvnw spring-boot:run
```

### Frontend

**Mock mode (default — no backend required):**
```bash
cd frontend
npm ci
npm run dev
```

**Live API mode (connects to backend on `:8080`):**
```bash
cd frontend
VITE_USE_API=true VITE_API_BASE_URL=http://localhost:8080 npm run dev
```

### Dev-Seed Accounts (`dev` profile only, password `demo1234`)

| Persona | Role | Login |
|---|---|---|
| Amara Osei | Director of Supervision | `/login` — `amara.osei@meridia-central.gov` |
| Chuka Eze | Supervisory Team Lead | `/login` — `chuka.eze@meridia-central.gov` |
| Samuel Tunde | System Administrator | `/login` — `samuel.tunde@meridia-central.gov` |
| Grace Mbeki | Institution Administrator | `/portal/login` — `MCB-001` / `grace.mbeki@meridianbank.demo` |

## Spring Profiles & Environment Variables

| Profile | Datasource | Dev Seeds | MFA Enforcement | Logging |
|---|---|---|---|---|
| `dev` | H2 (Postgres mode) or `SPRING_DATASOURCE_URL` | Enabled (`db/seed-dev`) | Off by default | Plain console |
| `prod` | PostgreSQL (`SPRING_DATASOURCE_URL`) | Disabled | Enforced for regulators | Structured JSON (ECS) |

Key backend environment variables:
- `SPRING_PROFILES_ACTIVE`: `dev` or `prod`
- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`
- `APP_JWT_SECRET`: required outside `dev` (minimum 32 bytes)
- `APP_CORS_ALLOWED_ORIGINS`: comma-separated allowed origins
- `APP_BOOTSTRAP_ADMIN_EMAIL` / `APP_BOOTSTRAP_ADMIN_PASSWORD`: optional one-time initial System Administrator bootstrap
- `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `APP_MAIL_ENABLED`

Key frontend environment variables (`frontend/.env.example`):
- `VITE_USE_API`: `'true'` to use live `Api*Service`s; defaults to mock mode when omitted
- `VITE_API_BASE_URL`: backend origin (e.g. `http://localhost:8080`, or empty string `""` behind nginx `/api/` proxy)

## Testing

```bash
# Backend unit & integration tests (H2)
cd backend && ./mvnw test -DexcludedGroups=postgres

# Backend real-PostgreSQL migration smoke test (requires Docker)
cd backend && ./mvnw test -Dgroups=postgres

# Frontend lint, typecheck/build, and unit/RTL tests
cd frontend && npm run lint && npm run build && npm test

# Playwright end-to-end tests (Journeys A–E + Portal against live stack)
cd frontend && npm run test:e2e
```
