# Roadline Towing & Transport

A full-stack demonstration platform for towing, roadside assistance, recovery, and specialized vehicle transport. It includes a public marketing site, structured service intake, customer tracking, and a staff operations console.

The included company details, reviews, drivers, vehicles, and service content are demonstration data. Replace them and confirm all operational, legal, insurance, and pricing claims before production use.

## Stack

- Frontend: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Lucide icons
- Backend: Django 5, Django REST Framework, SimpleJWT, Celery, PostgreSQL
- API documentation: drf-spectacular / OpenAPI 3
- Local task and cache services: Redis
- Deployment: Docker Compose, Gunicorn, WhiteNoise, Next.js standalone output

## Implemented Features

### Public website

- Home, about, services, fleet, service areas, contact, FAQ, request, tracking, privacy, and terms pages
- Twelve seeded service pages with contextual FAQs, related services, SEO metadata, and JSON-LD
- Responsive service, fleet, area, and FAQ search/filter interfaces
- Seven-step request form with validation, idempotency, service preselection, and receipt reference
- Public reference tracking with masked customer data and a status progress rail
- Contact form with consent, honeypot protection, and throttling
- API-backed pages with structured fallback content when the backend is unavailable
- Sitemap, robots policy, Open Graph metadata, local fonts, and local demonstration imagery

### Operations console

- Staff-only JWT login at `/admin/login`
- Dashboard totals, daily intake, recent requests, and notifications
- Searchable and filterable request list with pagination
- Request detail with customer, route, vehicle, notes, quotes, and activity history
- Guarded workflow transitions, cancellation reasons, assignment, final pricing, and completion
- Fleet and driver records with create/edit panels and availability management
- Admin routes are excluded from indexing

### Backend

- PostgreSQL models and migrations for content, services, locations, fleet, drivers, customers, requests, quotes, invoices, notifications, and staff users
- Public and authenticated admin APIs with filtering, search, ordering, and pagination
- Atomic request workflow with status history and driver/vehicle availability handling
- Eager local email tasks and Redis-backed Celery tasks in Docker
- Structured API error envelopes with request IDs
- Throttled public intake, tracking, contact, and staff login
- Nineteen API/workflow tests

## Quick Start with Docker

Prerequisites: Docker Desktop with Compose v2+.

```powershell
docker compose up --build -d
docker compose exec backend python manage.py seed_content
docker compose exec backend python manage.py createsuperuser --email admin@roadline.example
```

The seed command is idempotent and does not create staff users. `createsuperuser` prompts for the administrator name, email, and password; the custom user manager creates an active administrator role. To use the login screen's demo credential fill, choose `AdminPass!2026` when prompted; otherwise use the credentials you set. Replace or remove the demo credential panel before production.

Open:

- Public website: http://localhost:3000
- Staff console: http://localhost:3000/admin/login
- API: http://localhost:8000/api/v1/
- API docs: http://localhost:8000/api/docs/
- Health check: http://localhost:8000/api/v1/health/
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
CREATE DATABASE roadline_towing;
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
python backend\manage.py createsuperuser --email admin@roadline.example
python backend\manage.py runserver
```

Adjust `backend/.env` for your PostgreSQL user and password. The example configuration uses an empty local password and database `roadline_towing`.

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

`NEXT_PUBLIC_API_URL` is embedded during the Next.js production build. Rebuild the frontend when the public API domain changes.

On Windows, prefer `127.0.0.1` over `localhost` for local frontend and API links when the Django development server is bound to IPv4, because `localhost` may resolve to `::1` first.

## Verification

Backend tests:

```powershell
$env:PYTHONPATH = "backend"
python backend\manage.py test tests --debug-mode --verbosity 1
```

`--debug-mode` is required only for this workstation's Python 3.14 + Django 5.0 combination, where expected error logging can crash the admin email handler. Docker and the declared Django 5.2 dependency do not require that workaround.

Frontend checks:

```powershell
Set-Location frontend
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
npm.cmd start
```

The production build prepares a self-contained `.next/standalone` server and copies local static assets into it. `npm start` runs that server; set `API_INTERNAL_URL` to the backend API before starting.

## Staff Workflow

1. Sign in at `/admin/login`.
2. Open **Requests** and review a new request.
3. Move it through **Pending review**, prepare a quote if needed, and **Confirm** it.
4. In the detail panel, assign an available active driver and vehicle. This advances the request to **Driver assigned**.
5. Continue through **En route** and **In progress**.
6. Record the final price, then mark the request **Completed**. The assigned driver and vehicle are released back to available.
7. Cancellations require a reason and also release assigned resources.

Workflow transitions are guarded on the server. The browser does not write status directly.

## Main API Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `POST /api/v1/requests/` | Public, throttled | Submit a service request |
| `GET /api/v1/requests/{reference}/?verification=` | Public, throttled | Track a request after verifying the phone (4+ digits) or email; returns masked contact and driver names |
| `POST /api/v1/auth/login/` | Public, throttled | Staff JWT login |
| `POST /api/v1/auth/refresh/` | Public | Rotate staff access token |
| `GET /api/v1/admin/dashboard/` | Staff | Operations totals and recent activity |
| `/api/v1/admin/requests/` | Staff | Request list, detail, updates, transitions, assignment, quotes |
| `/api/v1/admin/vehicles/` | Staff | Fleet CRUD and availability |
| `/api/v1/admin/drivers/` | Staff | Driver CRUD and availability |
| `/api/v1/admin/notifications/` | Staff | Notification list and read actions |

Full interactive documentation is available at `/api/docs/`.

## Production Checklist

Before deploying publicly:

- Replace all demonstration company, service, fleet, driver, testimonial, legal, and contact content.
- Replace demonstration images with owned or fully documented licensed assets and record photographer, source URL, and licence for each file.
- Set `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD`; Compose now refuses to start without them and Django refuses to boot with `DJANGO_DEBUG=False` and no secret key.
- Set `DJANGO_DEBUG=False`, a real `DJANGO_ALLOWED_HOSTS`, HTTPS, `DJANGO_SECURE_COOKIES=True`, HSTS, and `SECURE_SSL_REDIRECT=True` behind TLS. The Compose defaults disable secure cookies only so the plain-HTTP local demo can use Django admin.
- Set `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, and `NEXT_PUBLIC_SITE_URL` to production domains.
- Staff sessions are stored in HttpOnly, SameSite=Lax cookies managed by the Next.js BFF routes (`/api/auth/*`, `/api/admin/*`). Set `COOKIE_SECURE=true` (or use an `https://` `NEXT_PUBLIC_SITE_URL`) in production. No JWT is stored in browser localStorage.
- Keep `NEXT_PUBLIC_DEMO_MODE` unset/false in production so demonstration fallback content is never shown if the API is unavailable.
- Build the frontend with the production `NEXT_PUBLIC_API_URL`.
- Configure a transactional email provider and verify sender reputation and deliverability.
- Keep Redis and the Celery worker running for queued email and notification tasks.
- Use managed PostgreSQL backups, migrations during release, and durable object storage for media.
- Run `python manage.py check --deploy` and review every warning.
- Rotate and protect staff credentials; use individual accounts instead of a shared demo login.
- Add monitoring, centralized logs, rate-limit-aware caching, and error alerting.
- Confirm privacy policy, consent language, retention periods, and legal disclosures with the operating company.

## Image and Content Licensing

The included JPEG files under `frontend/public/images/` are demonstration assets. Their original source and licence metadata were not embedded in the files. Before commercial launch, replace them with production-cleared imagery and maintain a credit file that lists each filename, photographer or owner, source URL, licence, and download date. Do not assume the current files are cleared for commercial use.

## Project Structure

```text
backend/
  apps/                 Django domain apps and APIs
  config/               Settings, URLs, WSGI, and Celery
  tests/                API and workflow tests
frontend/
  app/(site)/           Public pages
  app/admin/            Staff console routes
  components/           Site, admin, form, and UI components
  lib/                  API clients, types, fallbacks, and utilities
  public/               Local images and fonts
docs/                   Architecture notes
docker-compose.yml      PostgreSQL, Redis, backend, worker, and frontend
```
