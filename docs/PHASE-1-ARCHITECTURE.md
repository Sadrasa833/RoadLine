# Phase 1 — Requirements Analysis & System Architecture

Project: SAM Services Group Platform (originally: Roadline Towing & Transport)
Status: Architecture v1.1 — historical planning document; see the note below
Date: 2026-11-23 (original); rebrand notes added 2026-12-17

> **Note (2026-12-17):** This document records the original Phase-1 plan.
> Where the implemented system differs, the implementation is authoritative:
>
> - **Brand:** the platform is now **SAM Services Group** (blue identity,
>   `647-581-0088`, `642 Sheppard Ave East, Toronto, ON M2K 1B9`). The design
>   tokens in §10 below have been updated to the SAM blue palette.
> - **Service catalog:** the active catalog is exactly **3 categories and
>   14 services** (Roadside Assistance, Towing Services, Transportation),
>   defined in `backend/apps/services/catalog.py` — not "14 fixed
>   categories". Old Roadline services live in a `legacy` history bucket.
> - **Internationalization:** the implemented product is **English-only**.
>   Persian/RTL, django-modeltranslation, locale routing, and bilingual
>   emails (§6, §7.4, phases 2–8 below) were **not built** and are deferred;
>   no localized routes or translation layers exist in the codebase.
> - Catalog, migration, and legacy-mapping details:
>   `docs/SERVICE_CATALOG_MIGRATION.md`.

> **Implementation note (2026-12-17):** This document records the original
> phase-1 architecture plan. The shipped build is the English-language SAM
> Services Group platform with the exact 3-category / 14-service catalog
> (Roadside Assistance, Towing Services, Transportation) defined in
> `backend/apps/services/catalog.py` and `frontend/lib/catalog.ts`. Where this
> plan describes different category/service details (for example the Service
> model row below), the implemented catalog and migration notes in
> [`SERVICE_CATALOG_MIGRATION.md`](SERVICE_CATALOG_MIGRATION.md) take
> precedence.

---

## 1. Summary

The platform is a public marketing website plus a lead and service-request
management system for a towing and transportation company. Version 1 covers:

- Bilingual public website (English LTR default, Persian RTL) covering home,
  about, services, fleet, service areas, and contact
- Online multi-step towing request with reference numbers, localized emails,
  and notifications
- Django Admin as the operational back office
- Versioned REST API for all public and administrative functionality
- SEO, accessibility, security, and performance foundations
- Infrastructure ready for a future dispatch/fleet/customer-portal product

Version 1 is **not** a live dispatch system. Real-time GPS tracking, route
optimization, driver mobile apps, SMS, accounting integrations, and customer
self-service portals are explicitly out of scope. The data model and API are
designed so those can be added without restructuring.

## 2. Non-negotiable product rules

1. **No invented business facts.** Company name, phone numbers, addresses,
   service cities, fleet units, statistics, certifications, awards, years in
   business, and testimonials are configuration/content, never hardcoded.
2. **No invented social proof.** Public stats, testimonials, and review schema
   render only when an administrator has entered verified content and marked it
   publishable. Sample fixtures are labeled `SAMPLE` and load only in
   development.
3. **No invented coverage.** A service-area page can be published only with
   real local content; the homepage does not claim coverage until areas are
   configured.
4. **A submitted request is not a confirmed job.** The UI and emails state that
   the request is received, not accepted, priced, or dispatched.
5. **No fake integrations.** Maps, email, Stripe, and S3 features activate only
   when configured; otherwise the UI degrades gracefully and admin shows
   configuration status. No mock endpoints in production paths.
6. **Language integrity.** Persian pages are not machine-translated
   placeholders; incomplete translations are never indexed or silently mixed
   into indexed content. UI and transactional messages ship fully translated.

## 3. Key assumptions (to validate)

| # | Assumption | Impact if wrong |
|---|-----------|-----------------|
| A1 | Single operating company; bilingual public site (English default/LTR, Persian/RTL); staff back office is English-only in v1 | Regional specifics still pending |
| A2 | Django Admin is the v1 operations UI (allowed by spec); a custom dashboard is a later phase | Phase 7 scope |
| A3 | Customers do not need accounts; they submit and track by reference | Auth scope |
| A4 | Payments are deferred; quotes/invoices are recorded, Stripe is an optional later integration | Phases 6/8 |
| A5 | Operational region/timezone/currency are configurable settings | Defaults, tax, SEO |
| A6 | No verified company content exists yet; the site ships with an explicit setup state | Launch readiness |
| A7 | Deployment target is a Linux VPS with Docker Compose + Nginx | Infra docs |
| A8 | The client supplies and approves Persian copy; until then Persian launch pages are gated | Launch readiness |

## 4. Architectural decisions

| ID | Decision | Rationale |
|----|----------|-----------|
| D1 | Monorepo: `frontend` (Next.js) + `backend` (Django) + `infrastructure` | Matches required structure; independent deploys |
| D2 | Next.js App Router, React Server Components by default | SEO/SSR content, minimal client JS |
| D3 | Django 5.2 LTS + DRF 3.18, PostgreSQL 17, Redis 7, Celery 5.5 | LTS stability for long-lived platform |
| D4 | Public content rendered server-side; ISR (5 min default) + signed webhook revalidation from Django on content save | Fast, fresh, low DB load |
| D5 | Client forms (request wizard, contact) call the public REST API directly with CORS allowlist + layered throttling | Required API-first architecture; simple, transparent |
| D6 | Staff API auth: JWT (SimpleJWT, short access token, refresh rotation + blacklist); Django Admin uses session auth + CSRF | Clear separation; future SPA admin |
| D7 | Business logic in model/service layer (`services/` modules), not views or serializers | Testability, workflow integrity |
| D8 | Custom UUID-PK user model from day one | Hard to change later |
| D9 | Requests store contact/vehicle/address snapshots; optional links to Customer/Driver/Vehicle | Historical accuracy when records change |
| D10 | Reference numbers: configurable prefix + Crockford base32 suffix (50 bits), unique, non-sequential; tracking endpoint throttled and PII-masked | Human-readable, unguessable, safe lookup |
| D11 | Status changes only through a transition service with an explicit state machine, writing status history + audit log | Spec requirement, prevents invalid states |
| D12 | Media on S3-compatible storage in prod; local volume in dev; uploads validated and EXIF-stripped | Security and portability |
| D13 | No business data in frontend code; typed API clients generated/handwritten from OpenAPI contract kept in `docs/api` | Single source of truth |
| D14 | Payments behind feature flag; no card data ever stored | PCI scope reduction |
| D15 | Bilingual public site with locale-prefixed routes `/en/...` and `/fa/...`; root redirects to `/en`; UI copy via next-intl; language switcher preserves the current route | Explicit RTL URLs and clean bilingual SEO without cookie-dependent redirects |
| D16 | CMS translations via django-modeltranslation; public API accepts `lang` (`en` or `fa`); incomplete Persian content is excluded from Persian navigation/sitemap and served as `noindex` fallback; UI, validation messages, and transactional emails are fully localized | No mixed-language SEO; editors see translation completeness |
| D17 | v1 uses stable Latin-script slugs for both locales; localized Persian slugs are revisited before launch | Protects URL stability while keeping translated content and metadata |
| D18 | Locale-aware display formatting via `Intl` (Jalali calendar and Persian digits on `fa` pages; ISO/UTC in storage and admin) | Authentic Persian UX without polluting stored data |

Verified tool versions at time of writing (pin exact versions in lockfiles):
Next.js 16.4.x, React 19.3.x, Tailwind CSS 4.3.x, Django 6.1.x available
(LTS 5.2 chosen), DRF 3.18.x, Node 22 LTS (Docker), Python 3.13.
Additional verified packages: django-modeltranslation 0.20.x (Django >= 5.1),
next-intl 4.16.x (Next.js 16 compatible).

## 5. System topology

```
Browser
  |
  v
Nginx (TLS, compression, rate limits, security headers)
  |-- /            -> Next.js (standalone server, RSC/ISR)
  |-- /admin/      -> Django (gunicorn)
  |-- /api/        -> Django REST API
  |-- /static/     -> collected static files
  |-- /media/      -> local media (dev) / S3 redirects (prod)
  |
  +--> PostgreSQL 17        (system of record)
  +--> Redis 7              (cache, DRF throttles, Celery broker)
  +--> Celery worker + beat (email, webhooks, revalidation, retries)
  +--> SMTP provider        (transactional email)
  +--> Google Maps Platform (client map + Places autocomplete)
  +--> Stripe               (optional, feature-flagged)
  +--> S3-compatible store  (media in production)

Next.js server --server-side fetch (internal API URL)--> Django
Django --signed HTTP webhook--> Next.js /api/revalidate
```

Dev Compose runs PostgreSQL, Redis, backend, Celery worker, and Next.js.
Production Compose adds Nginx and runs gunicorn; PostgreSQL/Redis may be managed
services. Optional MinIO profile emulates S3 locally; default dev uses local
media.

## 6. Repository layout

> **Implemented layout (2026-12-17):** the shipped repository is
> **English-only** — there are no `messages/*.json`, `src/[locale]`, or
> `src/i18n/` directories. The actual frontend layout is `frontend/app/`
> (public and admin routes), `frontend/components/`, `frontend/lib/`
> (including the mirrored catalog), `frontend/public/`, and
> `frontend/tests/`. The tree below is the original bilingual plan.

```
/frontend
  messages/en.json         UI copy (English)
  messages/fa.json         UI copy (Persian)
  src/app/[locale]/        localized routes, metadata, sitemap, robots
  src/components/          ui/ and layout/ primitives (LTR/RTL aware)
  src/features/            service-request wizard, contact, tracking
  src/i18n/                locale config, routing, formatters, direction
  src/lib/                 api client, seo, validation, formatting
  src/types/               API and domain types
  src/styles/              tokens, globals
  public/                  icons, verified brand assets only
/backend
  config/                  settings (base/dev/prod), celery, urls, asgi/wsgi
  apps/accounts/           custom user, roles, auth endpoints
  apps/customers/          customer records, admin
  apps/drivers/            driver records, assignment
  apps/fleet/              vehicle categories, vehicles, images
  apps/services/           services, benefits, steps, faqs
  apps/requests/           service requests, state machine, history, quotes
  apps/content/            pages, service areas, locations, testimonials,
                           company settings
  apps/payments/           invoices, payments (Stripe scaffolding, disabled)
  apps/notifications/      notifications, templates, Celery tasks
  apps/common/             base models, audit log, mixins, pagination, errors
  apps/api/                versioned URL conf, schema, shared serializers
  fixtures/                sample dev data, clearly labeled
  locale/                  Django message translations (English, Persian)
  tests/
/infrastructure
  docker/                  Dockerfiles, entrypoints
  nginx/                   site config, security headers, rate limits
docs/                      architecture, API contract, runbooks, content guide
docker-compose.yml / docker-compose.prod.yml
.env.example
README.md
```

## 7. Backend architecture

Layering inside each Django app:

- `models.py` — persistence, constraints, validation that must always hold
- `services.py` — workflows (status transitions, reference generation,
  assignment, pricing) in atomic transactions
- `selectors.py` — read queries for listings/dashboards
- `serializers.py` — API input/output validation and shaping
- `views.py` / `api.py` — thin HTTP layer, permissions, throttles
- `admin.py` — operations UI, restricted fieldsets, audited actions
- `tasks.py` — Celery jobs (emails, notifications, revalidation)
- `tests/` — models, services, API, permissions

Rules:

- Views contain no business rules. Status transitions cannot be performed by
  directly writing `request.status`.
- All timestamps UTC; presentation converts to configured timezone.
- Money as `Decimal(10,2)` with explicit currency; never float.
- All list endpoints paginated (page size 20, max 100) and ordering
  allowlisted.
- Errors use one envelope: `{"error": {"code", "message", "details",
  "request_id"}}`.
- API versioned in the path: `/api/v1/`.
- OpenAPI 3 generated with drf-spectacular; schema/docs restricted to staff in
  production.
- Locale is resolved once per request (`lang` query parameter, then
  `Accept-Language`) and passed explicitly to selectors; no implicit global
  language state leaks into stored data.

### 7.1 Roles and permissions

| Role | Access |
|------|--------|
| Anonymous | Published content; create request; create contact message; track own request by high-entropy reference |
| Customer (future) | Reserved; registration feature-flagged off in v1 |
| Dispatcher (staff group) | Requests, assignments, drivers, vehicles, customers |
| Content editor | Services, pages, service areas, fleet content, FAQs, testimonials, SEO fields |
| Finance (future) | Quotes, invoices, payments (read/write), no customer PII beyond billing |
| Administrator | Everything, settings, users, audit log |

Enforced with DRF permission classes for the API and Django permissions/groups
for Admin. Admin endpoints require `is_staff` plus the relevant group.

### 7.2 Request workflow

States: `new`, `pending_review`, `quoted`, `confirmed`, `driver_assigned`,
`en_route`, `in_progress`, `completed`, `cancelled`.

Allowed transitions:

```
new            -> pending_review | cancelled
pending_review -> quoted | confirmed | cancelled
quoted         -> confirmed | cancelled
confirmed      -> driver_assigned | cancelled
driver_assigned-> en_route | confirmed (unassign) | cancelled
en_route       -> in_progress | cancelled
in_progress    -> completed | cancelled
completed      -> (terminal)
cancelled      -> (terminal)
```

Guards:

- `driver_assigned` requires an available driver and vehicle; assigning
  records both and notifies the customer that a driver was assigned.
- `completed` records a final price (required unless marked non-billable with
  a reason) and completion time.
- Cancellation requires a reason from `pending_review` onward.
- Reverting `driver_assigned` clears the assignment.
- Every transition is atomic, appends `RequestStatusHistory`, writes
  `AuditLog`, and enqueues a customer/staff notification when applicable.

### 7.3 Request reference format

`{PREFIX}-{YYYY}-{XXXXX-XXXXX}`, e.g. `TOW-2026-7K4Q9-M2XP8`. Crockford base32,
10 characters from `secrets`, collision-checked, indexed unique. Prefix is a
company setting. Lookup endpoint returns limited, masked customer details and
is throttled (30/hour/IP); no enumeration possible in practice.

### 7.4 Internationalization

> **Not implemented — deferred.** The shipped product is English-only: no
> `LocaleMiddleware`, no django-modeltranslation, no `?lang=` parameter, and
> no Persian copy. The bullets below describe the original plan only.

- Django `LANGUAGES = [en (default), fa]`, `LocaleMiddleware`, and
  `USE_I18N = True`; stored timestamps remain UTC.
- Translatable content fields are registered with django-modeltranslation and
  edited through language-tabbed Django Admin forms. Covered fields include
  service and category names/descriptions/SEO, page copy, FAQ, testimonial
  quotes, service-area content, fleet descriptions, and settings hero copy.
- Public content endpoints accept `?lang=en|fa` (default `en`; unsupported
  values return 400) or `Accept-Language`. Responses include the resolved
  locale, per-item translation status, and `available_locales`.
- Fallback policy: if a Persian translation is incomplete, the item is served
  in English with a visible "translation pending" notice, excluded from the
  Persian sitemap/navigation, and marked `noindex` when reached directly.
  Home, About, Contact, and the request flow must be fully translated before
  Persian launch.
- UI chrome, validation summaries, and transactional emails are fully
  localized from message catalogs; API validation returns machine-readable
  error codes that the frontend translates.
- `ServiceRequest.locale` and `ContactMessage.locale` are captured at
  submission and select the customer email language; staff notifications stay
  English.
- Dates and numbers are formatted client-side with `Intl`; APIs exchange ISO
  8601 UTC timestamps and decimal strings only. Addresses remain free-text
  fields (no forced country-specific format).

## 8. Data model

All tables: UUID primary keys, `created_at`/`updated_at`, explicit indexes,
`on_delete` chosen per record type. Sensitive data is minimized. Translatable
fields follow section 7.4; per-locale publication applies where noted.

### Accounts and people

| Model | Key fields and rules |
|-------|----------------------|
| User (accounts) | Custom `AbstractUser`; UUID PK; unique email; phone; roles via groups; staff-only flag |
| Customer | Linked user optional; name, company, email, phone, alt phone, notes; soft duplicate detection on normalized email/phone; no login required |
| Driver | User optional; name, phone, email; license number/class/expiry stored but staff-only and never serialized publicly; employment status; availability; default vehicle; notes |

### Fleet

| Model | Key fields and rules |
|-------|----------------------|
| VehicleCategory | Name and description translatable, slug, sort order, active |
| Vehicle | Category FK, name, unit number (unique when set), translatable description, specs JSONB (validated key/value list; labels from a controlled, localized vocabulary), capacity (max weight kg, deck length m), registration/plate/expiry (staff-only), maintenance status, availability, public/active flags, sort order |
| VehicleImage | Vehicle FK, image, alt text, sort order; validated type/size, EXIF stripped |

Public fleet serialization excludes registration, maintenance, and internal
notes. No specifications are displayed unless entered by staff.

### Services and content

| Model | Key fields and rules |
|-------|----------------------|
| Service | Slug unique, category (3 active categories plus `legacy` history bucket; 14 catalog services), translatable short/long description (rich text sanitized) and SEO, hero image, icon, benefits and steps (ordered child tables, translatable), related services M2M, service areas M2M (blank = all), price note (default "Contact for a quote"), featured/active/legacy |
| ServiceBenefit / ServiceStep | Ordered, translatable title + description per service |
| Faq | Translatable question and sanitized answer, optional service FK, optional service-area FK, category, order, published |
| Testimonial | Author, company, city, translatable quote, `original_locale`, rating optional, source URL optional, received date, consent confirmed (required to publish), service FK optional, published per locale |
| WebsitePage | Slug unique, template (standard/legal), translatable title/hero/body (sanitized HTML)/SEO, per-locale publish state/time |
| ServiceArea | City, region, country, slug unique, translatable local content (rich text, must be unique and substantive to publish), landmarks/notes, lat/lng, hero image, featured services M2M, translatable SEO, per-locale publish state, active |
| Location | Verified physical facility (HQ/yard): name, address, hours, phone, lat/lng, public flag, primary flag; used on Contact and LocalBusiness schema only |
| CompanySettings | Singleton: legal/display name, translatable tagline, hero copy and default SEO, localized display name optional, phone, emergency phone, email, address, structured hours, social links, service-region label, default locale, currency, timezone, map center/zoom, logo/favicon, notification recipients, request prefix, feature flags (payments, testimonials, stats, captcha), policy version |
| ContactMessage | Name, email, phone, subject, message, source page, locale, consent, read/spam flags, timestamps |
| AuditLog | Actor, action, object type/id, redacted changes JSON, IP, user agent, timestamp |

Deletion behavior: content referenced by history is protected (`PROTECT`) or
archived; user/customer deletion anonymizes rather than cascades when linked to
a request. Requests keep snapshots so history survives.

### Requests, quotes, invoices, payments

| Model | Key fields and rules |
|-------|----------------------|
| ServiceRequest | Reference unique; service FK PROTECT; customer FK SET_NULL plus snapshot name/phone/email; vehicle type/make/model/year/condition/description; pickup/destination address snapshots with city, region, postal code, lat/lng; destination-known flag; request type (emergency/scheduled); scheduled date + window; status; priority; assigned driver/vehicle; estimated/final price + currency + non-billable reason; internal notes; customer notes; `locale` (email/UI language); consent/policy version; timestamps incl. completed/cancelled; source |
| RequestStatusHistory | Request FK CASCADE; from/to status; actor; note; timestamp; indexed by request+created |
| Quote | Request FK; version; line items JSONB; amount/currency; valid-until; status (draft/sent/accepted/declined/expired); created by; unique (request, version) |
| Invoice | Number unique; request FK; billing snapshot; subtotal/tax/total; status; due/issued/paid dates; PDF optional; external provider ID (no card data) |
| Payment | Invoice FK; amount/currency; provider; provider reference unique per provider; status; paid time; webhook payload (no card data) |

Indexes: request `(status, created_at)`, `reference` unique, `lower(email)`,
`phone`, `scheduled_date`; quote/invoice by request; history by request+time;
service/area slugs unique. Optional `pg_trgm` search later.

## 9. API v1 surface

Public (no auth; read-only unless noted; cached). All content endpoints accept
`?lang=en|fa` (default `en`) and return `locale`, `available_locales`, and
translation status; write endpoints record the submitted locale.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/site/` | Company settings, branding, feature flags, hours, emergency CTA |
| GET | `/api/v1/services/` | List, filter by category/featured |
| GET | `/api/v1/services/{slug}/` | Service detail incl. benefits, steps, FAQs, related |
| GET | `/api/v1/fleet/` | Public vehicles, filter by category |
| GET | `/api/v1/fleet/categories/` | Categories |
| GET | `/api/v1/service-areas/` | Published areas |
| GET | `/api/v1/service-areas/{slug}/` | Local page content |
| GET | `/api/v1/faqs/` | Published FAQs, filter by service/area |
| GET | `/api/v1/testimonials/` | Published, consented only |
| GET | `/api/v1/pages/{slug}/` | Published CMS page |
| POST | `/api/v1/requests/` | Create request; returns reference; honeypot; 5/hour/IP |
| GET | `/api/v1/requests/{reference}/` | Tracking; masked PII; 30/hour/IP |
| POST | `/api/v1/contact/` | Contact message; 5/hour/IP |
| GET | `/api/v1/health/` | DB/Redis readiness (minimal) |

Auth:

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/v1/auth/login/` | JWT access + rotating refresh (staff) |
| POST | `/api/v1/auth/refresh/` | Refresh with rotation/blacklist |
| POST | `/api/v1/auth/logout/` | Blacklist refresh token |
| POST | `/api/v1/auth/password-reset/` | Rate-limited; no user enumeration |
| POST | `/api/v1/auth/register/` | Present but feature-flagged off in v1 |

Admin (staff JWT; filters, search, ordering, pagination):

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/v1/admin/dashboard/` | Counts by status, today's schedule, recent activity |
| GET/PATCH | `/api/v1/admin/requests/` | List/detail; PATCH limited to mutable fields |
| POST | `/api/v1/admin/requests/{id}/transition/` | Validated state change |
| POST | `/api/v1/admin/requests/{id}/assign-driver/` | Driver + vehicle assignment |
| GET | `/api/v1/admin/requests/{id}/timeline/` | History + notes + notifications |
| CRUD | `/api/v1/admin/customers/`, `/drivers/`, `/vehicles/` | Operations data |
| GET | `/api/v1/admin/audit-log/` | Read-only audit trail |

Notes:

- Public serializers expose only published fields; internal notes, plate data,
  license data, and exact customer PII are never public.
- `GET /requests/{reference}/` masks phone/email and omits internal notes.
- Validation mirrors server rules; DRF is the source of truth.
- Throttles: anon 60/min general; forms 5/hour; tracking 30/hour; login
  5/min. Nginx adds a coarse per-IP limit on write endpoints.
- Admin list views include `status`, `service`, `created_at`, `scheduled_date`
  filters and search on reference/name/phone/email.
- Admin APIs and Django Admin are English-only in v1. Customer-facing emails
  follow `ServiceRequest.locale`; staff notification emails are English.
- OpenAPI documents the `lang` parameter and localized response shapes; cache
  keys/tags include the locale to prevent cross-language leakage.

## 10. Frontend architecture and design

### Design system

- Brand tokens in Tailwind v4 `@theme`: deep navy `#0B1B33`, professional blue
  `#1D4ED8`, white, cool gray `#F3F4F6`, charcoal `#1F2937`, restrained
  light-blue accent `#DBEAFE` (SAM Services Group blue identity; the original
  safety orange `#F97316` accent is retired).
- Type: Inter for Latin UI/body, Barlow Condensed (OFL, self-hosted via
  `next/font`) for industrial Latin display headings, and Vazirmatn (OFL) for
  Persian UI and display, with Persian-adjusted line heights. Fluid type scale.
- Direction: `<html lang dir>` per locale (`en` LTR, `fa` RTL). Layouts use CSS
  logical properties (`ms/me`, `ps/pe`, `start/end`) and direction-aware icons
  rather than mirrored copies. Phone, email, reference-number, map, and numeric
  inputs remain LTR within Persian pages.
- Radius 4–6 px (not pill-heavy), strong 8-pt spacing rhythm, 1 px steel
  borders, restrained shadows, blue reserved for primary actions and links.
- Photography-led sections with dark navy overlays; no gradient-heavy AI look,
  no unlicensed imagery. Until licensed photos are supplied, use a deliberate
  "image pending" layout that still looks finished (solid navy panel,
  typographic treatment, capability list) and never fake fleet photos.
- Components: utility bar, accessible header with desktop mega-menu and mobile
  drawer, breadcrumbs, hero variants, section heading, CTA band, service card,
  fleet card, FAQ accordion, testimonial, coverage list/map, stepper, form
  controls, alerts, empty/loading/error states, sticky mobile call/quote bar,
  language switcher (EN/FA, preserves the current route).
- Motion: 150–250 ms transitions only; honors `prefers-reduced-motion`.
- Accessibility: WCAG 2.2 AA targets, keyboard nav, focus rings, labeled
  fields, error summaries in the wizard, no color-only state. RTL is tested as
  a first-class layout, not a CSS flip afterthought.

### Routes

```
/                              Redirects to /en
/[locale]                      Home (en | fa)
/[locale]/about                About (CMS)
/[locale]/services             Services index
/[locale]/services/[slug]      Service detail (published per locale)
/[locale]/fleet                Fleet
/[locale]/service-areas        Coverage index
/[locale]/service-areas/[slug] Local page (published per locale)
/[locale]/contact              Contact + map
/[locale]/request              Multi-step request wizard (client)
/[locale]/request/success      Confirmation with reference
/[locale]/track                Optional reference lookup (read-only)
/[locale]/[legal pages]        From WebsitePage (privacy, terms)
/robots.txt, /sitemap.xml      Locale-aware generation from API data
```

Locale prefixes are explicit for both languages; `/` redirects deterministically
to `/en` (no cookie-based variant selection, which would hurt caching and SEO).
Django Admin at `/admin/` behind the API host. No admin UI ships in the Next
app in v1.

### Request wizard

Client component with seven steps matching the spec, `react-hook-form` + Zod
per-step validation, summary review, consent confirmation, duplicate-submit
protection, server error mapping, and accessible progression. All labels,
validation, date/time pickers, and the summary are localized; Persian display
uses Jalali dates and Persian digits, while the payload stays ISO/UTC with the
submitted `locale`. Address steps use Google Places Autocomplete when a key is
configured; users can always enter addresses manually. Map selection is an
optional enhancement. Success page shows the reference and explicit "request
received, not yet confirmed" language in the active locale; no summary is
persisted in URLs.

### Data fetching and caching

- RSC server-side fetch through a typed API client with time-based ISR
  (`revalidate = 300`) and tag revalidation; cache tags include locale.
- Django content saves trigger a Celery task that calls Next.js
  `/api/revalidate` with a shared secret (HMAC) for every affected locale tag.
- Frontend tolerates API/maps/email outages: cached content fallback, clear
  error states, no blank screens.
- No client-side content fetching for SEO-critical pages. Locale is resolved by
  `[locale]` routing and forwarded to the API; UI catalogs load server-side.

### SEO

- `generateMetadata` per route with API-driven, locale-specific
  titles/descriptions/canonicals/Open Graph; `metadataBase` from `SITE_URL`.
- `hreflang` alternates for `en`, `fa`, and `x-default` on every localized
  page; self-referencing canonicals; translated content must not duplicate the
  English version.
- JSON-LD: Organization/LocalBusiness (verified fields only), WebSite,
  BreadcrumbList, Service, FAQPage (published FAQs only). No
  aggregateRating/review markup unless real, consented testimonials exist.
- Locale-aware dynamic sitemap with alternate links; robots disallows
  `/admin`, `/api`, `/request/success`; semantic landmarks, alt text, internal
  linking between services, areas, and fleet.
- Service-area publishing gate: unique local content required per locale
  (editorial checklist in admin); prevents low-quality doorway pages in either
  language.

## 11. Security

- Secrets exclusively via environment; `.env.example` documents keys, no real
  values committed. No company data in frontend code.
- Django security settings for production: HSTS, secure/HttpOnly/SameSite
  cookies, SSL redirect, allowed hosts, trusted CSRF origins, clickjacking
  protection, referrer policy, restrictive CSP (Next + Maps allowlisted).
- CORS allowlist for the public site only; no credentials on public endpoints.
- JWT: short-lived access, rotated/blacklisted refresh, rate-limited login;
  staff-only permissions; Django Admin session + CSRF.
- Argon2 password hashing; throttled login and password reset; no user
  enumeration.
- Input validation at serializer level; ORM only (no raw SQL); rich-text
  sanitization server-side; escape by default in React; uploads validated,
  size-limited, EXIF-stripped, served with safe headers.
- Request tracking requires high-entropy reference and returns masked data.
- PII minimized in logs; audit log for all staff mutations and status changes;
  no card data anywhere; Stripe IDs only.
- Backups: nightly `pg_dump` + media sync, documented restore runbook,
  retention policy in README.
- Dependencies pinned, vulnerability scanning in CI; Docker images run as
  non-root.

## 12. Testing and quality gates

Backend (pytest + pytest-django + factory_boy):

- Model constraints/validation; reference uniqueness/format
- State machine: every allowed and rejected transition, guards, history, audit
- API: public shapes (no internal leakage), filtering, pagination, throttles
- Permissions: anonymous/customer/editor/dispatcher/admin boundaries
- Request creation: happy path, invalid steps, honeypot, notifications queued
- Contact and tracking behavior; password reset non-enumeration
- Translation fallbacks: `lang` validation, noindex behavior, localized emails
- Dashboard counts

Frontend (Vitest + Testing Library; Playwright):

- Component/form validation and error states; wizard navigation and summary
- Locale routing, language switching (path preservation), `dir`/font behavior,
  localized formatting, and hreflang/sitemap output
- A11y checks on core pages (axe), including Persian RTL pages
- E2E: successful request in both locales, invalid submission, tracking
  lookup, contact, mobile navigation, admin denial without staff session,
  status update via API
- Visual responsiveness at 375/768/1440 px in LTR and RTL

CI (GitHub Actions): backend lint (`ruff`) + tests with PostgreSQL/Redis
services; frontend lint, typecheck (strict), tests, production build;
Playwright smoke on PRs. No phase is "done" unless its tests pass.

## 13. Infrastructure

- `docker-compose.yml` (dev): postgres, redis, backend, worker, frontend;
  hot reload volumes; media volume; optional MinIO profile.
- `docker-compose.prod.yml`: nginx, frontend (standalone), backend
  (gunicorn), worker, beat, redis; PostgreSQL/S3 recommended managed.
- `.env.example` with sections: Django, database, Redis/Celery, email, frontend
  URLs, maps, S3, Stripe, security, revalidation.
- Dockerfiles: multi-stage, non-root users, health checks; backend entrypoint
  runs migrations and collectstatic explicitly (never silently in request
  path); gunicorn timeouts and worker count documented.
- Nginx: TLS termination, HTTP/2, gzip/brotli where available, static/media
  caching, request-size limits, per-IP rate limits on write endpoints,
  security headers, `client_max_body_size` tuned for uploads.
- Health endpoints: API readiness (DB/Redis); Next health route; compose
  healthchecks.
- Logging: structured request logs with request IDs, no PII; optional Sentry
  DSN.
- Deployment runbook: initial provision, DNS/TLS, env, migrations, fixtures
  policy, backups, restore drill, updates/rollbacks.

## 14. Phase plan and exit gates

> **Status note (2026-12-17):** the platform was built as an English-only SAM
> Services Group product; the i18n/locale/translation items in phases 2–8
> below were deferred and never implemented. The rebrand (exact 3-category /
> 14-service catalog, conditional wizard, blue identity, legacy-data
> migration) was completed and rehearsed — see
> `docs/SERVICE_CATALOG_MIGRATION.md`.

| Phase | Deliverable | Exit gate |
|-------|-------------|-----------|
| 1 | This document + scope decisions | Business inputs received; decisions confirmed |
| 2 | Repo scaffold, Docker dev, i18n foundation, custom user, core settings models, CI skeleton | `docker compose up` healthy; migrations run; locale routing and baseline tests pass |
| 3 | Full models with translations, state machine, localized content APIs, admin, notifications, OpenAPI, tests | API tests + workflow tests green; no internal data leaks or cross-locale leakage |
| 4 | Frontend scaffold, design tokens, LTR/RTL UI primitives, bilingual header/footer/layout | Lint/typecheck/build green; responsive LTR and RTL shells reviewed |
| 5 | Bilingual public pages + localized SEO + CMS translation wiring | Pages render from real CMS data per locale; metadata/hreflang/sitemap valid |
| 6 | Localized request wizard + tracking + bilingual emails + success flow | E2E request journeys pass in en and fa; reference issued; confirmation sent |
| 7 | Operations: Django Admin tuning with translation tabs, dashboard API, assignment flow | Dispatcher can run a request end-to-end; translation completeness visible |
| 8 | Maps, S3, revalidation, optional Stripe scaffolding | Integrations work when configured; degrade when not |
| 9 | Bilingual security/SEO/perf/a11y hardening + RTL audits | Checklists pass; Lighthouse targets met on key English and Persian templates |
| 10 | Deployment docs, backups, README, final QA | Fresh-environment deploy reproducible from docs |

## 15. Required client inputs (blocking launch, not build)

Company and brand:
- Display name, legal name, tagline, logo (SVG/PNG), favicon
- Persian brand name/transliteration and approved bilingual glossary
- Confirmation or revision of the proposed palette/typography
- Primary and emergency phone numbers, email, business hours
- Verified address(es)/yards and map location; social profile URLs

Coverage and services:
- Country/region, timezone, currency
- Confirmed list of served cities (service-area pages are not auto-generated)
- Confirmed services actually offered and approved copy
- Licensing/insurance/certification claims (only if verifiable)

Operational content:
- Persian copy for services, pages, FAQs, and service areas, with a named
  native-speaker reviewer and final approval
- Real fleet units: names, categories, specs, photos, availability policy
- Real driver records for admin (never public)
- Testimonials with written consent and source; or none
- Verified statistics (only if they should appear)

Legal and integrations:
- Privacy policy / terms text (or approval to draft placeholders for legal
  review)
- Google Maps API key with restricted referrers/billing alerts
- SMTP/transactional email credentials; SPF/DKIM/DMARC status
- S3-compatible bucket credentials (prod)
- Stripe account/keys if payments are approved

## 16. Confirmed decisions and remaining questions

Confirmed scope (2026-11-23):

- Setup-mode placeholders; no verified company details invented, no coverage
  pages until confirmed cities are provided
- Stripe deferred; quotes/invoices modeled with a feature flag
- Reference-based request tracking; no customer accounts in v1
- Django Admin is the v1 operations interface
- VPS + Docker Compose + Nginx deployment
- Bilingual public site: English (default) + Persian (RTL)

Remaining questions (do not block Phase 2):

1. Confirm the proposed `/en` + `/fa` URL scheme, Latin-script slugs for v1,
   and English as the default locale.
2. Confirm Persian date/number preferences (Jalali calendar and Persian digits
   on `fa` pages, Latin digits in staff tools) and who owns translation QA.
3. When will verified company details, service-city list, and licensed
   photography be available? These gate public launch, not development.
4. Is a Persian-language SMS or phone callback required later, or is bilingual
   email sufficient for v1 notifications?

## 17. Risks and mitigations

| Risk | Mitigation |
|------|------------|
| Missing real content delays launch | Setup mode hides unverified sections; content checklist and admin publishing gates |
| Scope creep into full dispatch | Explicit non-goals; API/model foundation only; phases gated |
| Unlicensed imagery | No bundled third-party photos; image slots with placeholders; client supplies licensed assets |
| Map API cost/abuse | Restricted keys, autocomplete only when configured, manual address fallback |
| Spam requests | Honeypot, layered rate limiting, optional CAPTCHA flag; no email harvesting in responses |
| Status corruption | Single transition service, DB constraints, tests, audit log |
| PII exposure | Public serializer allowlists, masked tracking, staff-only fields, log redaction |
| SEO doorway pages | Publish gates requiring unique area content; manual review |
| Incomplete Persian translations | Per-locale publishing gates, admin completeness indicators, localized sitemap exclusions, `noindex` fallbacks |
| RTL layout regressions | Logical CSS properties from day one, RTL screenshot tests, native-speaker review |
| Persian copy accuracy | Client-approved glossary and reviewer; no machine-generated public marketing copy |
| Jalali/date or digit confusion | ISO/UTC storage, `Intl` display only, explicit date preview in request confirmations |
| Backup/integration failure | Health checks, notification retries, documented restore drill |
| Long-term maintenance | LTS versions, pinned dependencies, CI, documentation |
