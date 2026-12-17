# Production Readiness Audit

- Audit date: 2026-12-17 (rebrand audit; original code audit 2026-12-04)
- Repository state: working tree, no release tag; changes not committed
- Target: **SAM Services Group** (Django API + Next.js BFF/UI), rebranded from
  the Roadline demonstration platform with an exact 3-category / 14-service
  catalog and safe legacy-data migration

## Verdict

**READY FOR BETA ONLY**

All code-level gates in this audit pass on PostgreSQL: backend tests (133 +
41 subtests), lint, Django checks, migration drift, frontend lint, TypeScript,
BFF/catalog tests (41), a production Next.js build, and a **disposable
PostgreSQL migration rehearsal** covering the rebrand migrations forward,
backward, re-applied, plus seed idempotency and a fresh install. The
application is suitable for a controlled beta.

It is **not** certified for production release yet because the deployment path
was not executed end-to-end in this environment. Specifically, Docker runtime
smoke tests, a live Redis/Celery readiness check, real SMTP delivery, the
GitHub Actions workflow, and a migration against production-like data have not
run. Business facts that were never supplied (email, hours, coverage,
testimonials, logo, licensed photography) are still blank by design. The
release blockers are listed at the end of this document.

## Evidence

### Backend

| Check | Command | Result |
| --- | --- | --- |
| Test suite (PostgreSQL) | `backend\.venv\Scripts\python.exe -m pytest` | PASS: **133 tests + 41 subtests passed; 0 failures** (2026-12-17) |
| PostgreSQL concurrency | included in pytest | PASS: customer identity and assignment concurrency tests ran against PostgreSQL (`vendor=postgresql`), not SQLite |
| Catalog & rebrand tests | included in pytest (`tests/test_catalog.py`, 20 tests) | PASS: exact 3/14 catalog, category choices, legacy rejection, conditional validation for all 14 services, history readability, revenue-by-category/legacy bucket, branding/contact facts, customer email signatures with SAM address |
| Lint | `python -m ruff check .` | PASS: 0 findings |
| Django system check | `python manage.py check` | PASS: no issues |
| Migration drift | `python manage.py makemigrations --check --dry-run` | PASS: no changes detected |
| Local migrations | `python manage.py showmigrations` | PASS: all apps applied, including `services.0002/0003`, `content.0002/0003`, `requests.0004` |
| Fresh install | `CREATE DATABASE sam_services` → `migrate` → `seed_content` | PASS: 14 active catalog services, SAM contact facts, 3 labelled sample units, no drift |
| Migration rehearsal | disposable PostgreSQL clone (see below) | PASS: forward, reverse, re-apply, seed idempotency |
| Deployment check | `python manage.py check --deploy` with production-like env | PASS with warnings: no security errors; warnings are optional HSTS subdomain/preload settings and pre-existing drf-spectacular schema annotations |
| Compose syntax, development | `docker compose -f docker-compose.yml config --quiet` | PASS |
| Compose syntax, production | `docker compose --env-file production.env.example -f docker-compose.prod.yml config --quiet` | PASS |

### Frontend

| Check | Command | Result |
| --- | --- | --- |
| ESLint | `npm run lint` | PASS: 0 errors/warnings |
| TypeScript | `npx tsc --noEmit` | PASS |
| BFF + catalog tests | `npm run test:bff` | PASS: **41 tests, 0 failed** (28 BFF, 13 catalog) |
| Production build | `npm run build` | PASS: Next.js production build, all routes generated, standalone server assets prepared |

Catalog regression tests assert the exact three categories and fourteen
services, reject every old Roadline slug, validate conditional request fields,
assert supplied phone/address facts and blank unknowns, and scan active
frontend sources for old-brand text, legacy links, orange theme remnants, and
missing images.

Environment warnings: Node reports `MODULE_TYPELESS_PACKAGE_JSON` while
loading the TypeScript BFF/catalog modules in tests. It is a performance
warning only; the tests pass.

### Not run / blocked

| Item | Status | Why |
| --- | --- | --- |
| Docker image build and container smoke test | BLOCKED | Docker daemon not running in the audit environment |
| Live Redis cache/broker readiness | NOT RUN | No Redis server available locally; readiness failure paths are unit-tested and mocked |
| Live Celery worker ping | NOT RUN | Requires running Redis and worker containers |
| SMTP OTP and notification delivery | NOT RUN | No real SMTP credentials in the audit environment |
| GitHub Actions execution | NOT RUN | Workflow file updated for SAM (database, BFF/catalog tests, site URL) and reviewed locally, but not executed on GitHub |
| Staging deployment / production-like data migration | NOT RUN | The rebrand migrations were rehearsed forward/backward on a disposable PostgreSQL clone (see below); a staging environment with production-like data was not provided |
| Load/performance test | NOT RUN | No production-scale dataset or load harness |

## Remediation results

### Customer identity concurrency — PASS

- Canonical email/phone keys are stored separately from display fields.
- A partial unique constraint (`unique_customer_identity`) enforces one profile
  per non-empty email/phone pair on PostgreSQL.
- `get_or_create_customer` resolves races through the database constraint,
  re-reads the winner, and re-raises unrelated integrity errors.
- Migration `0002` backfills keys, merges duplicates into the oldest profile,
  reassigns service requests, and adds the constraint. It was applied locally.
- Unit and PostgreSQL concurrency tests pass.

### BFF request-size protection — PASS

- Authenticated BFF requests are streamed through a bounded reader before being
  forwarded; declared and actual body sizes are both enforced.
- Oversized or unreadable bodies return 413/400 without buffering the full body.
- Backend responses are streamed instead of fully buffered.
- `BFF_MAX_REQUEST_BYTES` is documented and wired for development and
  production Compose; hard ceiling is 50 MiB.
- 28 BFF tests pass, including misleading `Content-Length`, malformed headers,
  unreadable streams, and normal/empty bodies.

### Authentication and logout — PASS

- Logout uses `ScopedRateThrottle` with the `logout` scope (`LOGOUT_RATE`,
  default `30/min`).
- Missing, invalid, expired, and already-blacklisted refresh tokens return a
  generic 400.
- Only `TokenError` is caught; unexpected failures produce a 500 instead of a
  false success.
- Refresh-token rotation is verified: logout blacklists the current token and
  subsequent refresh attempts fail.
- Settings tests include the new throttle scope.

### Health and readiness — PASS (with deployment smoke test outstanding)

- `GET /api/v1/health/live/` returns 200 without touching dependencies.
- `GET /api/v1/health/ready/` checks PostgreSQL, shared cache, and optionally
  Celery workers with a hard wall-clock bound.
- Readiness returns 503 with component status words and never exposes exception
  details, broker URLs, or credentials.
- `/api/v1/health/` remains a readiness alias.
- Backend container healthchecks use liveness to avoid a worker-dependency
  restart loop; the worker has its own `celery inspect ping` healthcheck.
- Unit tests cover healthy, database-failure, cache-failure, worker-required,
  worker-disabled, liveness-independence, alias, and bounded-probe cases.

### Executive dashboard accuracy and scalability — PASS

- `awaiting_driver_assignment` now counts only CONFIRMED requests with no
  `assigned_driver`; confirmed jobs with a driver are excluded from both the
  bottleneck and the 24-hour at-risk queue.
- Receivables exclude DRAFT and VOID invoices, plus PAID invoices missing
  `paid_on`. A PAID invoice whose `paid_on` is after a historical snapshot is
  still counted as outstanding at that snapshot. PAID invoices missing
  `paid_on` are excluded from revenue and remain visible in coverage plus a
  warning.
- Invoice aging is one database aggregate with explicit boundaries: not due
  (no due date or due on/after period end), 1-30, 31-60, 61-90, and over 90
  (91+) days past due. No invoice rows are materialized in Python.
- Fleet and driver availability are explicitly labelled `company_wide` in the
  API and UI; filters affect job counts only.
- Executive tests cover the new boundaries, paid-without-date exclusion,
  driver-assigned exclusion, and availability labels.

### Executive audit integrity — PASS

- CSV export now fails closed when `ExecutiveAuditEvent` cannot be written:
  503 `AUDIT_UNAVAILABLE`, JSON error, no CSV, no attachment header.
- A failure-path test patches audit persistence and verifies no export is
  returned and no audit row is fabricated.
- Successful exports still record actor, client IP, period, filters, basis,
  status, and row count.

### Rebrand catalog & data migration — PASS (local rehearsal)

- Single source of truth: `backend/apps/services/catalog.py` mirrored by
  `frontend/lib/catalog.ts`; both are locked by tests (20 backend
  catalog/branding tests in `backend/tests/test_catalog.py`, 13 frontend
  catalog tests in `frontend/tests/catalog.test.mjs`).
- Exactly 3 categories / 14 active services after migration, split 4/4/6;
  every old Roadline service is retired to a `legacy` history bucket
  (inactive, never deleted, never remapped).
- Historical requests, invoices, audit rows, and service titles are unchanged;
  revenue math verified identical before/after (925.00 collected, 1325.00
  completed value in the fixture set) with paid legacy revenue grouped under
  **Legacy / uncategorized**.
- Data migrations reverse cleanly (rehearsed) and re-apply to full forward
  state; `seed_content` is idempotent across repeated runs.
- Full procedure, fixture set, 286-assertion rehearsal results (26
  post-migration checks, 69 post-seed checks, reverse/re-apply, full-schema
  reverse/re-migrate), findings, and caveats:
  `docs/SERVICE_CATALOG_MIGRATION.md`.

### CI workflows — UPDATED, NOT EXECUTED

`.github/workflows/ci.yml` defines:

- Backend job on PostgreSQL 16 and Redis 7: dependency install, ruff, Django
  check, migration drift, and the full pytest suite (133 tests).
- Frontend job: `npm ci`, ESLint, TypeScript, BFF + catalog tests (41), and
  production build.

The workflow has not run on GitHub yet; local scripts it invokes were run
individually and pass.

## Release blockers

Before changing this verdict to **READY FOR PRODUCTION**:

1. Run the CI workflow on GitHub (now including the BFF + catalog test step)
   and require it on the release commit.
2. Build and start `docker-compose.prod.yml` on a staging host; verify backend
   liveness, readiness (database + Redis + worker), worker ping, and frontend
   start under the production environment file.
3. Re-run the rebrand migrations (see `docs/SERVICE_CATALOG_MIGRATION.md`)
   against a staging copy of the real production database, with a validated
   backup/restore, and review legacy/uncategorized revenue rows with the
   business before go-live.
4. Verify real SMTP delivery for tracking OTP, customer request/status emails
   (including the SAM Services Group signature and address), and staff
   notifications.
5. Run a dashboard/report performance test on realistic data volume and record
   query timings.
6. Enter the remaining unsupplied business facts (verified email, hours,
   coverage, testimonials, logo) through the admin; confirm nothing
   unknown is published.
7. Decide whether HSTS subdomain inclusion and preload are safe for the final
   domain; they are intentionally opt-in today.

## Notes and accepted risks

- `check --deploy` exits 0 with 30 warnings: 28 drf-spectacular schema
  warnings (untyped serializer methods and enum-name collisions) plus 2
  optional HSTS warnings (`security.W005`, `security.W021`). There are no
  security errors; the schema warnings do not affect runtime behavior but
  should be cleaned up before publishing a polished OpenAPI contract.
- `pytest` emits 101 warnings: Django 6.0 `CheckConstraint.check` deprecation
  notices and a missing local `backend/staticfiles/` directory warning during
  tests. Neither affects test outcomes.
- HSTS subdomain inclusion and preload remain disabled by configuration; this
  is the safer default until every subdomain is HTTPS-ready.
- Redis and Docker are mandatory for production; local development can run
  without Redis because Celery is eager and the cache is in-memory.
- No secrets or customer PII are included in this audit.
