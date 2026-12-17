# SAM Services Group — Operations Platform

A full-stack platform for **SAM Services Group**: a public marketing site,
structured service intake for the exact SAM catalog (Roadside Assistance,
Towing Services, and Transportation), customer request tracking, and a staff
operations console with executive reporting.

Supplied business facts used throughout the platform:

- Company: SAM Services Group
- Phone: [647-581-0088](tel:+16475810088)
- Address: 642 Sheppard Ave East, Toronto, ON M2K 1B9
- Primary color: blue (professional blue `#1D4ED8`, deep navy, white/cool-gray
  backgrounds, restrained light-blue accents)

No email address, business hours, pricing, guarantees, coverage areas,
ratings, certifications, or logo were supplied, so those fields stay blank
until an operator enters verified values — nothing is invented. Fleet and
driver rows created by the seed are clearly labelled demonstration records.
The complete catalog, legacy-data mapping, and the rehearsed migration
procedure are documented in
[`docs/SERVICE_CATALOG_MIGRATION.md`](docs/SERVICE_CATALOG_MIGRATION.md).

**Current readiness verdict: READY FOR BETA ONLY.** Code-level gates pass
(backend 133 tests, frontend 41 tests, lint, types, production build, and a
disposable-PostgreSQL migration rehearsal), but Docker runtime, live
Redis/Celery, SMTP delivery, CI execution, and a staging migration on
production-like data remain outstanding. See
[`PRODUCTION_READINESS_AUDIT.md`](PRODUCTION_READINESS_AUDIT.md) for evidence
and release blockers.

## Stack

- Frontend: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Lucide icons
- Backend: Django 5, Django REST Framework, SimpleJWT, Celery, PostgreSQL
- API documentation: drf-spectacular / OpenAPI 3
- Local task and cache services: Redis
- Deployment: Docker Compose, Gunicorn, WhiteNoise, Next.js standalone output

## Implemented Features

### Public website

- Home, about, services, fleet, service areas, contact, FAQ, request, tracking, privacy, and terms pages
- Exactly **3 service categories and 14 service pages** (4 Roadside Assistance, 4 Towing Services, 6 Transportation), each with SAM-specific copy, contextual FAQs, related services, SEO metadata, and JSON-LD; centralized in `backend/apps/services/catalog.py` and mirrored in `frontend/lib/catalog.ts`
- Category strip and grouped catalog navigation; old Roadline services/slugs are retired from every public list, filter, and link
- Responsive service, fleet, area, and FAQ search/filter interfaces with accessible empty states
- Conditional request wizard: steps are built from the selected service's spec (Service → Details → optional Vehicle → Pickup → optional Destination → Contact → Schedule → Review), asking only relevant questions (fuel type, tire issue, battery issue, lockout details, vehicle/watercraft/load/equipment/container dimensions and weight, pickup/destination where applicable), with idempotency, consent, honeypot protection, and a receipt reference (`SAM-…`)
- Public reference tracking with emailed one-time verification codes, masked customer data, and a status progress rail
- Contact form with consent, honeypot protection, and throttling; supplied phone (`647-581-0088`) and address are clickable (`tel:` and map search) on every page, and empty `mailto:` links are never rendered
- API-backed pages with structured fallback content only outside production builds (production renders blank/empty instead of sample data when the API is unavailable)
- Sitemap, robots policy, Open Graph/Twitter metadata, local fonts, and local demonstration imagery

### Operations console

- Staff-only JWT login at `/admin/login`
- Dashboard totals, daily intake, recent requests, and notifications
- Searchable and filterable request list (status, service, category) with pagination
- Request detail with customer, route, vehicle, conditional service details, notes, quotes, and activity history; legacy/historical requests stay readable with their original service title and a legacy badge
- Guarded workflow transitions, cancellation reasons, assignment, final pricing, and completion
- Fleet and driver records with create/edit panels and availability management
- Admin routes are excluded from indexing

### Executive dashboard

- Role-restricted executive workspace at `/admin/executive`
- Collected revenue from paid CAD invoices, recorded completed-job value, receivables, and invoice aging
- **Revenue grouped by category** (Roadside Assistance, Towing Services, Transportation) plus an explicit **Legacy / uncategorized** bucket for historical rows, with revenue by service/city mix, quote pipeline context, and period-over-period comparisons
- Service and city filters (service options are labelled with their category); report rows and CSV exports carry the category/legacy labels
- Operational pipeline, cycle times, bottlenecks, at-risk work, fleet capacity, driver workload, and customer retention
- Rule-based signals, alerts, data-quality warnings, and explicit unavailable-metric disclosures
- Request-level report with created/completed basis, status filters, pagination, and audited CSV export
- CSV exports exclude customer names, emails, phones, and internal notes; exports are capped at 10,000 rows
- See `CEO_DASHBOARD.md` for metric definitions, formulas, limitations, and access setup

### Backend

- Centralized service catalog in `apps/services/catalog.py`: the exact 3 categories / 14 services, conditional detail specs, choices, validators, copy, and FAQs; public/admin selection accepts only active catalog services
- Safe rebrand migrations that retire old services to a `legacy` history bucket without deleting or remapping anything (rehearsed forward/backward on disposable PostgreSQL — see `docs/SERVICE_CATALOG_MIGRATION.md`)
- PostgreSQL models and migrations for content, services, locations, fleet, drivers, customers, requests, quotes, invoices, notifications, and staff users
- Public and authenticated admin APIs with filtering, search, ordering, and pagination (request lists filter by status, service, and service category)
- Conditional request validation: only the fields relevant to the chosen service are required and stored in `ServiceRequest.service_details`; schedule/consent/honeypot/idempotency protections unchanged
- Atomic request workflow with status history and driver/vehicle availability handling
- Eager local email tasks and Redis-backed Celery tasks in Docker
- Structured API error envelopes with request IDs
- Throttled public intake, tracking OTP request/verification, contact, staff login, refresh, and logout
- Concurrency-safe customer identity resolution using normalized email/phone keys and a partial unique constraint
- Bounded BFF request bodies and fail-closed executive export auditing
- Separate liveness/readiness probes covering PostgreSQL, shared cache, and optional Celery worker reachability
- Django test suite (133 tests) covering catalog exactness and legacy rejection, conditional request workflows, history readability, branding/contact facts, tracking OTP lifecycle, rate limiting, permissions, production settings validation, workflow, customer identity concurrency, health probes, executive reporting (revenue by category, CSV privacy), and PostgreSQL assignment concurrency

## Quick Start with Docker

Prerequisites: Docker Desktop with Compose v2+.

```powershell
docker compose up --build -d
docker compose exec backend python manage.py seed_content
docker compose exec backend python manage.py createsuperuser --email admin@example.com
```

The seed command is idempotent and does not create staff users. `createsuperuser` prompts for the administrator name, email, and password; the custom user manager creates an active administrator role. The login form does not contain demo credentials or pre-filled passwords; use the account you create.

Open:

- Public website: http://localhost:3000
- Staff console: http://localhost:3000/admin/login
- API: http://localhost:8000/api/v1/
- API docs: http://localhost:8000/api/docs/
- Readiness check: http://localhost:8000/api/v1/health/ready/
- Liveness check: http://localhost:8000/api/v1/health/live/
- Django admin: http://localhost:8000/admin/

PostgreSQL is published on host port `5433` to avoid colliding with a local PostgreSQL installation. Container-to-container traffic uses `db:5432`.

Useful Docker commands:

```powershell
docker compose ps
docker compose logs -f backend worker frontend
docker compose exec backend python manage.py migrate
docker compose exec backend python manage.py shell
docker compose down
docker compose down -v
```

`docker compose down -v` permanently deletes the database, media, and Redis volumes.

## Local Development

### Prerequisites

- Python 3.12 or 3.13 recommended
- Node.js 20+ (the project has been built with Node 24)
- PostgreSQL 15+
- Redis is optional for local development; Celery runs tasks eagerly without it

### Backend

Create the PostgreSQL database:

```sql
CREATE DATABASE sam_services;
```

Set up the backend:

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
$env:PYTHONPATH = "backend"
python backend\manage.py migrate
python backend\manage.py seed_content
python backend\manage.py createsuperuser --email admin@example.com
python backend\manage.py runserver
```

Adjust `backend/.env` for your PostgreSQL user and password. The example configuration uses an empty local password and database `sam_services`. `seed_content` is idempotent: it upserts the 14 SAM services, SAM settings, FAQs, legal pages, and labelled sample fleet/driver rows, retires pre-rebrand sample fleet units, and never deletes historical service/request/invoice rows. If you are migrating an existing pre-rebrand database rather than starting fresh, back it up first and follow the runbook in [`docs/SERVICE_CATALOG_MIGRATION.md`](docs/SERVICE_CATALOG_MIGRATION.md) before running `migrate`.

### Frontend

```powershell
Set-Location frontend
Copy-Item .env.example .env.local
npm.cmd ci
npm.cmd run dev
```

Frontend environment variables:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Browser-facing API base URL, normally `http://127.0.0.1:8000/api/v1` |
| `API_INTERNAL_URL` | Server-side API URL, normally the same locally and `http://backend:8000/api/v1` in Docker |
| `NEXT_PUBLIC_SITE_URL` | Canonical public site URL used by metadata and the sitemap |
| `BFF_MAX_REQUEST_BYTES` | Maximum authenticated BFF request body size in bytes (default 5 MiB, hard ceiling 50 MiB) |

`NEXT_PUBLIC_API_URL` is embedded during the Next.js production build. Rebuild the frontend when the public API domain changes.

On Windows, prefer `127.0.0.1` over `localhost` for local frontend and API links when the Django development server is bound to IPv4, because `localhost` may resolve to `::1` first.

## Verification

Actual results from this working tree (2026-12-17, local PostgreSQL 17):

| Check | Command | Result |
| --- | --- | --- |
| Backend suite | `backend\.venv\Scripts\python.exe -m pytest` | **PASS: 133 tests + 41 subtests, 0 failures** (PostgreSQL; includes concurrency tests) |
| Django system check | `python manage.py check` | PASS: no issues |
| Migration drift | `python manage.py makemigrations --check --dry-run` | PASS: no changes detected |
| Backend lint | `python -m ruff check .` | PASS: 0 findings |
| Frontend tests (BFF + catalog) | `npm run test:bff` | **PASS: 41 tests, 0 failed** (28 BFF, 13 catalog) |
| Frontend lint | `npm run lint` | PASS: 0 errors/warnings |
| Frontend types | `npx tsc --noEmit` | PASS |
| Production build | `npm run build` | PASS: Next.js 16.4.6 production build |
| Migration rehearsal | disposable PostgreSQL clone | PASS: forward, reverse, re-apply, seed idempotency, fresh install — see `docs/SERVICE_CATALOG_MIGRATION.md` |

Backend tests (Django test runner):

```powershell
$env:PYTHONPATH = "backend"
python backend\manage.py test tests --verbosity 1
```

The same suite can be run with pytest from the backend directory (`pytest -q`; allow about ten minutes because the PostgreSQL concurrency tests exercise real row locks). Concurrency tests marked for PostgreSQL run when the test database uses PostgreSQL and are skipped on SQLite; SQLite does not validate `SELECT FOR UPDATE` semantics. Executive reporting tests are in `backend/tests/test_executive.py` and cover role restrictions, paid-invoice revenue (including revenue by category and the legacy/uncategorized bucket), quote separation, receivables exclusions, invoice-aging boundaries, retention, cycle times, filtering, timezone boundaries, CSV privacy, and fail-closed export auditing. Catalog exactness, conditional validation, legacy rejection, and history readability are covered by `backend/tests/test_catalog.py`. Health probe tests are in `backend/tests/test_health.py`; logout and refresh behavior is covered in `backend/tests/test_auth.py`.

CI runs the backend suite against PostgreSQL and Redis, plus lint, Django checks, migration drift, frontend lint, TypeScript, BFF/catalog tests, and a production build. See `.github/workflows/ci.yml`.

Use `--debug-mode` only as a local workaround if expected test error logging crashes your Python/Django combination. It is not required by the declared dependencies or Docker images.

Django deployment check with production settings (replace placeholders with real HTTPS values):

```powershell
$env:DJANGO_ENV = "production"
$env:DJANGO_DEBUG = "False"
$env:DJANGO_SECRET_KEY = "<at-least-50-random-characters>"
$env:DJANGO_ALLOWED_HOSTS = "samservicesgroup.example,backend"
$env:FRONTEND_URL = "https://samservicesgroup.example"
$env:CSRF_TRUSTED_ORIGINS = "https://samservicesgroup.example"
$env:CORS_ALLOWED_ORIGINS = "https://samservicesgroup.example"
$env:SECURE_SSL_REDIRECT = "True"
$env:DJANGO_SECURE_COOKIES = "True"
$env:SECURE_HSTS_SECONDS = "31536000"
$env:REDIS_URL = "redis://127.0.0.1:6379/0"
$env:DJANGO_EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
$env:EMAIL_HOST = "smtp.example.com"
$env:POSTGRES_PASSWORD = "<strong-database-password>"
python backend\manage.py check --deploy
```

Frontend checks:

```powershell
Set-Location frontend
npm.cmd run test:bff
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```

The production build prepares a self-contained `.next/standalone` server and copies local static assets into it. `npm start` runs that server; set `API_INTERNAL_URL` to the backend API before starting. When serving over HTTPS, the Next.js server forwards `X-Forwarded-Proto: https` and the incoming client IP to Django on the private network so SSR catalogue requests do not share a single throttle bucket; the reverse proxy must do the same for proxied public API requests.

## Staff Workflow

1. Sign in at `/admin/login`.
2. Open **Requests** and review a new request.
3. Move it through **Pending review**, prepare a quote if needed, and **Confirm** it.
4. In the detail panel, assign an available active driver and vehicle. This advances the request to **Driver assigned**.
5. Continue through **En route** and **In progress**.
6. Record the final price, then mark the request **Completed**. The assigned driver and vehicle are released back to available.
7. Cancellations require a reason and also release assigned resources.

Workflow transitions are guarded on the server. The browser does not write status directly.

### Executive access

Administrators can open `/admin/executive`. To create a dedicated executive
account, run from `backend`:

```powershell
.venv\Scripts\python.exe manage.py shell -c "from apps.accounts.models import User; User.objects.create_user(email='executive@example.com', password='<strong-password>', first_name='Executive', last_name='User', role=User.Role.EXECUTIVE, is_staff=True)"
```

The executive role can access only the executive dashboard, report, and CSV
export APIs. It cannot use operations endpoints. Administrators retain access
to both workspaces.

## Main API Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `POST /api/v1/requests/` | Public, throttled | Submit a service request |
| `POST /api/v1/requests/{reference}/verification/` | Public, throttled | Email a six-digit one-time tracking code |
| `POST /api/v1/requests/{reference}/verify/` | Public, throttled | Exchange a valid code for masked tracking details |
| `GET /api/v1/services/` and related catalogue routes | Public | Services, fleet, areas, locations, FAQs, testimonials, pages, site settings |
| `POST /api/v1/contact/` | Public, throttled | Submit a contact message |
| `POST /api/v1/auth/login/` | Public, throttled | Staff JWT login |
| `POST /api/v1/auth/refresh/` | Public, throttled | Rotate staff access token |
| `POST /api/v1/auth/logout/` | Public, throttled | Blacklist a refresh token |
| `GET /api/v1/admin/dashboard/` | Operations staff | Operations totals and recent activity |
| `/api/v1/admin/requests/` | Operations staff | Request list, detail, updates, transitions, assignment, quotes |
| `/api/v1/admin/vehicles/` | Operations staff | Fleet CRUD and availability |
| `/api/v1/admin/drivers/` | Operations staff | Driver CRUD and availability |
| `/api/v1/admin/notifications/` | Operations staff | Notification list and read actions |
| `GET /api/v1/admin/executive/dashboard/` | Executive or admin | Executive metrics, comparisons, signals, and data quality |
| `GET /api/v1/admin/executive/report/` | Executive or admin | Paginated request-level executive report |
| `GET /api/v1/admin/executive/report/export/` | Executive or admin | Audited CSV summary and detailed report |

Full interactive documentation is available at `/api/docs/`.

## Public Tracking and OTP

Tracking no longer accepts a phone number or email in a GET query string. Access uses two POST requests:

1. `POST /api/v1/requests/{reference}/verification/` with an empty JSON body. The response is always the same generic `202` message, whether or not the reference exists. If a matching request exists, a six-digit code is emailed to the customer address on file.
2. `POST /api/v1/requests/{reference}/verify/` with `{"code": "123456"}`. A valid code returns masked request details and is consumed. An incorrect, expired, reused, or malformed code returns a generic `400`.

OTP behaviour:

- Codes are generated with `secrets`, stored only as a keyed HMAC hash, and compared in constant time.
- Codes expire after `TRACKING_OTP_TTL_SECONDS` (default 600 seconds; allowed range 300-1800).
- Each code allows `TRACKING_OTP_MAX_ATTEMPTS` failed attempts (default 5; allowed range 3-10).
- Requesting a new code invalidates any previous unused code for the same request.
- A successfully verified code cannot be reused.
- If email delivery fails, the pending code is invalidated and the API still returns the same generic response.
- OTP values are never included in API responses or application log messages.

Tracking throttle scopes (all configurable, default values shown):

| Scope | Default | Applies to |
| --- | --- | --- |
| `tracking_otp_request` | `5/hour` | OTP requests by client IP |
| `tracking_otp_reference` | `5/hour` | OTP requests by tracking reference across IPs |
| `tracking_verify` | `20/hour` | Verification attempts by client IP |
| `tracking_verify_reference` | `20/hour` | Verification attempts by tracking reference across IPs |

Production throttling requires `REDIS_URL`; Django refuses to start with `DEBUG=False` without a shared cache so limits apply across all Gunicorn workers. Configure `DRF_NUM_PROXIES` to the number of trusted reverse proxies so client IPs are read from the correct `X-Forwarded-For` entry.

## Production Deployment

Production uses a separate Compose file that deliberately differs from local development:

```powershell
Copy-Item production.env.example production.env
# Fill every required value in production.env. Never commit it.
docker compose --env-file production.env -f docker-compose.prod.yml config
docker compose --env-file production.env -f docker-compose.prod.yml up -d --build
docker compose --env-file production.env -f docker-compose.prod.yml exec backend python manage.py createsuperuser --email admin@example.com
```

The production stack has these properties:

- Only the frontend container publishes a host port (`FRONTEND_PORT`, default 3000), and it binds to `127.0.0.1` so it is reachable only through a reverse proxy on the Docker host. PostgreSQL, Redis, Django/Gunicorn, and Celery are reachable only on the private Compose network.
- Django runs with `DJANGO_ENV=production`, `DJANGO_DEBUG=False`, `SECURE_SSL_REDIRECT=True`, secure session/CSRF cookies, and HSTS. Django refuses to start if any mandatory security setting is missing or unsafe.
- Compose requires `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `POSTGRES_*` credentials, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, `NEXT_PUBLIC_SITE_URL`, `DEFAULT_FROM_EMAIL`, and `STAFF_NOTIFICATION_EMAILS`. It fails before starting if they are empty.
- The backend hostname `backend` is added automatically to `DJANGO_ALLOWED_HOSTS` for private health checks and Next.js server-side proxying. It is not a public hostname.
- `NEXT_PUBLIC_DEMO_MODE` is forced off and sample API fallback data is never rendered in production builds.

Key production environment variables are documented in `production.env.example`. At minimum:

| Variable | Purpose |
| --- | --- |
| `DJANGO_ENV`, `DJANGO_DEBUG` | Must be `production` and `False`. |
| `DJANGO_SECRET_KEY` | Unique signing secret, at least 50 characters. It also keys OTP hashes. |
| `DJANGO_ALLOWED_HOSTS` | Public hostnames; `backend` is appended by Compose for private traffic. |
| `FRONTEND_URL`, `NEXT_PUBLIC_SITE_URL` | Public HTTPS site URL used for links, origin checks, and metadata. |
| `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS` | HTTPS origins allowed to call the API. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Private database credentials; the password must be strong and unique. |
| `REDIS_URL` | Mandatory shared cache/broker for throttling and Celery. |
| `DJANGO_EMAIL_BACKEND`, `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DEFAULT_FROM_EMAIL` | Real transactional email delivery for tracking OTPs and notifications. |
| `TRACKING_OTP_TTL_SECONDS`, `TRACKING_OTP_MAX_ATTEMPTS` | OTP lifetime (300-1800 seconds) and failed-attempt limit (3-10). |
| `TRACKING_OTP_REQUEST_RATE`, `TRACKING_OTP_REFERENCE_RATE`, `TRACKING_VERIFY_RATE`, `TRACKING_VERIFY_REFERENCE_RATE` | Per-IP and per-reference throttle rates. |
| `SECURE_SSL_REDIRECT`, `DJANGO_SECURE_COOKIES`, `SECURE_HSTS_SECONDS` | Mandatory HTTPS/cookie/HSTS settings; production refuses unsafe values. |
| `SECURE_HSTS_INCLUDE_SUBDOMAINS`, `SECURE_HSTS_PRELOAD` | Opt-in only after every subdomain/domain is HTTPS-ready. |
| `DRF_NUM_PROXIES` | Number of trusted reverse proxies in front of Django. |
| `COOKIE_SECURE` | Production always forces `true`; local HTTP development may set `false`. |
| `LOGOUT_RATE` | Logout throttle scope, default `30/min`. |
| `BFF_MAX_REQUEST_BYTES` | Authenticated BFF request body cap in bytes, default `5242880` (5 MiB). |
| `HEALTH_CHECK_CELERY`, `HEALTH_CELERY_TIMEOUT_SECONDS` | Readiness worker probe switch and wall-clock bound (defaults `True` and `1.0` in production). |

### Health probes

- `GET /api/v1/health/live/` returns `200 {"status":"ok"}` without touching dependencies. Use it for container liveness.
- `GET /api/v1/health/ready/` checks PostgreSQL and the shared cache, and optionally pings Celery workers with a bounded timeout. It returns `200` when ready or `503` with per-component status when not.
- `GET /api/v1/health/` remains an alias of readiness.

Compose uses liveness for the backend container so a transient worker outage does not restart the web process. The worker has its own `celery inspect ping` healthcheck, and readiness reports worker status when `HEALTH_CHECK_CELERY=True`.

Place a TLS-terminating reverse proxy (for example Caddy, nginx, or a managed load balancer) in front of the frontend container. It must:

- Terminate HTTPS for the public site and forward traffic to the frontend on port 3000.
- Send `X-Forwarded-Proto: https` and a correct `X-Forwarded-For` chain.
- Never proxy `/admin/` or backend port 8000 to the public internet. All API traffic should enter through the frontend's same-origin routes.
- Set an upload/body size limit appropriate for the 5 MB application upload cap.

If the reverse proxy runs as a container, join it to the Compose network and target `frontend:3000`; do not publish the frontend port on a public interface.

Set `DRF_NUM_PROXIES` to the exact number of trusted proxies in front of Django's view of the client address. A wrong value lets clients spoof rate-limit identities.

Redis is mandatory in production because DRF throttling uses a shared cache. `REDIS_URL` must be reachable by both the backend and Celery worker. PostgreSQL and Redis must not be published to the host or the public internet.

## Production Checklist

Before deploying publicly:

- Supplied company facts (SAM Services Group, `647-581-0088`, `642 Sheppard Ave East, Toronto, ON M2K 1B9`) are already in place; enter the remaining unknowns — verified email, business hours, service coverage, testimonials, social links, and a real logo — through the admin before launch. Nothing may be invented.
- Replace or hide the labelled sample fleet and driver rows with real, verified records; keep `DEMO_CONTENT_ENABLED=false` in production so sample rows and fallback data stay hidden.
- Review migrated legacy services and historical requests after upgrading an existing database; retired services remain non-selectable and labelled **Legacy / uncategorized** and must not be deleted or remapped. Confirm the rollback caveats in [`docs/SERVICE_CATALOG_MIGRATION.md`](docs/SERVICE_CATALOG_MIGRATION.md).
- Replace demonstration images with owned or fully documented licensed assets and record photographer, source URL, and licence for each file.
- Generate a unique `DJANGO_SECRET_KEY` of at least 50 characters and a strong `POSTGRES_PASSWORD`. Compose and Django both refuse unsafe/missing values.
- Set a real `DJANGO_ALLOWED_HOSTS` (public hostnames only; `backend` is appended for internal traffic), `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, and `NEXT_PUBLIC_SITE_URL` to the production HTTPS origins.
- Keep `SECURE_SSL_REDIRECT=True`, `DJANGO_SECURE_COOKIES=True`, and a positive `SECURE_HSTS_SECONDS`. Enable `SECURE_HSTS_INCLUDE_SUBDOMAINS` only when every subdomain is HTTPS-ready; enable `SECURE_HSTS_PRELOAD` only after confirming the domain meets preload requirements.
- Staff sessions are stored in HttpOnly, SameSite=Lax, Secure cookies managed by the Next.js BFF routes (`/api/auth/*`, `/api/admin/*`). No JWT is stored in browser localStorage, and the login form contains no demo credentials.
- Keep `NEXT_PUBLIC_DEMO_MODE` false/absent. Production builds never render fallback sample data even if the API is unavailable.
- Build the frontend with the production `NEXT_PUBLIC_API_URL=/api/v1` so browser API calls stay same-origin behind the reverse proxy.
- Configure a transactional email provider and verify sender reputation and deliverability. Console, file, locmem, and dummy email backends are rejected in production because tracking OTPs depend on real email delivery.
- Keep Redis and the Celery worker running for queued email, notifications, and shared throttling.
- Use managed PostgreSQL backups, migrations during release, and durable object storage for media.
- Run `python manage.py check --deploy` with production settings and review every warning.
- Rotate and protect staff credentials; use individual accounts instead of a shared login.
- Add monitoring, centralized logs, rate-limit alerting, and error alerting.
- Confirm privacy policy, consent language, retention periods, and legal disclosures with the operating company.

## Image and Content Licensing

The included JPEG files under `frontend/public/images/` are demonstration assets. Their original source and licence metadata were not embedded in the files. Before commercial launch, replace them with production-cleared imagery and maintain a credit file that lists each filename, photographer or owner, source URL, licence, and download date. Do not assume the current files are cleared for commercial use.

## Project Structure

```text
backend/
  apps/services/catalog.py  Single source of truth for the SAM catalog
  apps/                 Django domain apps and APIs
  config/               Settings, URLs, WSGI, and Celery
  tests/                API, workflow, and catalog tests
frontend/
  app/(site)/           Public pages
  app/admin/            Staff console routes
  components/           Site, admin, form, and UI components
  lib/catalog.ts        Mirrored catalog specs and validators
  lib/                  API clients, types, fallbacks, and utilities
  public/               Local images and fonts
  tests/                BFF and catalog regression tests
docs/
  SERVICE_CATALOG_MIGRATION.md  Exact catalog, legacy mapping, rehearsed migration
  PHASE-1-ARCHITECTURE.md       Architecture notes
CEO_DASHBOARD.md        Executive metric definitions, limitations, and setup
PRODUCTION_READINESS_AUDIT.md  Audit evidence and release blockers
docker-compose.yml      Development stack with published local ports
docker-compose.prod.yml Production stack; only the frontend is published
production.env.example  Production environment template
```
