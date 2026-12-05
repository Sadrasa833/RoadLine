# Production Readiness Audit

- Audit date: 2026-12-04
- Repository state: working tree, no release tag; changes not committed
- Target: Roadline Towing & Transport (Django API + Next.js BFF/UI)

## Verdict

**READY FOR BETA ONLY**

All code-level gates in this audit pass on PostgreSQL: backend tests, lint,
Django checks, migration drift, frontend lint, TypeScript, BFF tests, and a
production Next.js build. The application is suitable for a controlled beta.

It is **not** certified for production release yet because the deployment path
was not executed end-to-end in this environment. Specifically, Docker runtime
smoke tests, a live Redis/Celery readiness check, real SMTP delivery, and the
new GitHub Actions workflow have not run. The release blockers are listed at the
end of this document.

## Evidence

### Backend

| Check | Command | Result |
| --- | --- | --- |
| Test suite (PostgreSQL) | `backend\.venv\Scripts\python.exe -m pytest` | PASS: 113 tests collected and passed; 0 failures |
| PostgreSQL concurrency | included in pytest | PASS: customer identity and assignment concurrency tests ran against PostgreSQL (`vendor=postgresql`), not SQLite |
| Lint | `python -m ruff check .` | PASS: 0 findings after removing 5 pre-existing unused imports |
| Django system check | `python manage.py check` | PASS: no issues |
| Migration drift | `python manage.py makemigrations --check --dry-run` | PASS: no changes detected |
| Local migrations | `python manage.py showmigrations customers` | PASS: `0001_initial` and `0002_customer_identity_normalization` applied |
| Deployment check | `python manage.py check --deploy` with production-like env | PASS with warnings: no security errors; warnings are optional HSTS subdomain/preload settings and pre-existing drf-spectacular schema annotations |
| Compose syntax, development | `docker compose -f docker-compose.yml config --quiet` | PASS |
| Compose syntax, production | `docker compose --env-file production.env.example -f docker-compose.prod.yml config --quiet` | PASS |

### Frontend

| Check | Command | Result |
| --- | --- | --- |
| ESLint | `npm run lint` | PASS |
| TypeScript | `npx tsc --noEmit` | PASS |
| BFF tests | `npm run test:bff` | PASS: 28 tests |
| Production build | `npm run build` | PASS: Next.js 16.4.6 production build and standalone preparation |

Environment warnings: Node reports `MODULE_TYPELESS_PACKAGE_JSON` while loading
the TypeScript BFF module in tests. It is a performance warning only; the tests
pass.

### Not run / blocked

| Item | Status | Why |
| --- | --- | --- |
| Docker image build and container smoke test | BLOCKED | Docker daemon not running in the audit environment |
| Live Redis cache/broker readiness | NOT RUN | No Redis server available locally; readiness failure paths are unit-tested and mocked |
| Live Celery worker ping | NOT RUN | Requires running Redis and worker containers |
| SMTP OTP and notification delivery | NOT RUN | No real SMTP credentials in the audit environment |
| GitHub Actions execution | NOT RUN | Workflow file added and reviewed locally, but not executed on GitHub |
| Staging deployment / real-data migration rehearsal | NOT RUN | No staging environment provided |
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

### CI workflows — ADDED, NOT EXECUTED

`.github/workflows/ci.yml` defines:

- Backend job on PostgreSQL 16 and Redis 7: dependency install, ruff, Django
  check, migration drift, and the full pytest suite.
- Frontend job: `npm ci`, ESLint, TypeScript, BFF tests, and production build.

The workflow has not run on GitHub yet; local scripts it invokes were run
individually and pass.

## Release blockers

Before changing this verdict to **READY FOR PRODUCTION**:

1. Run the new CI workflow on GitHub and require it on the release commit.
2. Build and start `docker-compose.prod.yml` on a staging host; verify backend
   liveness, readiness (database + Redis + worker), worker ping, and frontend
   start under the production environment file.
3. Rehearse migration `customers.0002` against a production-like database copy,
   with backup/restore validation and duplicate-customer review.
4. Verify real SMTP delivery for tracking OTP and staff notifications.
5. Run a dashboard/report performance test on realistic data volume and record
   query timings.
6. Decide whether HSTS subdomain inclusion and preload are safe for the final
   domain; they are intentionally opt-in today.

## Notes and accepted risks

- `check --deploy` emits drf-spectacular schema warnings (untyped serializer
  methods and enum-name collisions). They do not affect runtime behavior but
  should be cleaned up before publishing a polished OpenAPI contract.
- HSTS subdomain inclusion and preload remain disabled by configuration; this
  is the safer default until every subdomain is HTTPS-ready.
- Redis and Docker are mandatory for production; local development can run
  without Redis because Celery is eager and the cache is in-memory.
- No secrets or customer PII are included in this audit.
