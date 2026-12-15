# SAM Services Group Rebrand Plan

> Phase 1 — inspection and planning only. No application code, existing file, database, migration, configuration, or deployment file has been changed.
>
> Repository inspected: `Sadrasa833/RoadLine`  
> Branch: `main`  
> Inspected commit: `440f17d24008ca9ceab999af545204a759f60994`  
> Date: 2026-12-16

## 1. Executive summary

RoadLine is a full-stack service-request and operations platform, not just a static website. It currently combines a Next.js public website and admin interface with a Django REST backend, PostgreSQL persistence, Redis/Celery task support, service/content catalogue management, customer/request workflows, invoicing, fleet/driver operations, and an executive dashboard.

The rebrand should therefore be treated as a controlled catalogue, content, and identity migration. The existing operational workflow should be preserved. In particular, service records are referenced by historical requests using a protected foreign key, so replacing or deleting catalogue rows without a migration strategy can damage request history or fail at the database level.

The recommended approach is to keep the current technical architecture, replace the public-facing Roadline identity and seeded catalogue with SAM Services Group content, adapt the intake form to the new service-specific information, and preserve old records as historical/inactive data rather than deleting them.

## 2. Current project architecture

### Repository layout

- `.github/workflows/ci.yml` — CI workflow.
- `backend/` — Django project, REST API, domain apps, migrations, tests, and requirements.
- `frontend/` — Next.js App Router application, public pages, admin pages, reusable components, API/BFF helpers, assets, and tests.
- `docs/` — project documentation.
- `docker-compose.yml`, `docker-compose.prod.yml` — local and production container definitions.
- `production.env.example` — production environment variable template.
- Root documentation includes `README.md`, `CEO_DASHBOARD.md`, and `PRODUCTION_READINESS_AUDIT.md`.

### Technology

- Frontend: Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Lucide icons.
- Backend: Django 5, Django REST Framework, SimpleJWT, Celery.
- Data/services: PostgreSQL, Redis.
- API schema: drf-spectacular / OpenAPI.
- Deployment: Docker Compose, Gunicorn, WhiteNoise, Next.js standalone output.

### Backend domain apps

The installed Django apps include common utilities, accounts, customers, drivers, fleet, services, locations, content, requests, notifications, and executive reporting.

Important domain relationships observed:

- `ServiceRequest.service` points to `services.Service` with `on_delete=PROTECT`.
- FAQs and testimonials can point to a service with nullable `SET_NULL` relationships.
- Request records contain customer/contact data, pickup and destination data, vehicle information, schedule, status, assignment, price, and audit/workflow history.
- The service catalogue is database-backed and seeded by `backend/apps/content/management/commands/seed_content.py`.
- `CompanySettings` stores editable company name, contact numbers, email, city/region, service region, hours, social links, request prefix, and demo notice.

### Frontend routes and major components

Public site route group:

- `frontend/app/(site)/page.tsx` — home.
- `frontend/app/(site)/about/page.tsx`
- `frontend/app/(site)/services/page.tsx`
- `frontend/app/(site)/services/[slug]/page.tsx`
- `frontend/app/(site)/request/page.tsx`
- `frontend/app/(site)/contact/page.tsx`
- `frontend/app/(site)/fleet/page.tsx`
- `frontend/app/(site)/service-areas/page.tsx`
- `frontend/app/(site)/faq/page.tsx`
- `frontend/app/(site)/track/page.tsx`
- `frontend/app/(site)/privacy-policy/page.tsx`
- `frontend/app/(site)/terms-and-conditions/page.tsx`
- `frontend/app/(site)/layout.tsx`

Admin routes include dashboard, request list/detail, fleet, drivers, executive dashboard, and login under `frontend/app/admin/`.

Reusable public components include the site logo/header/footer, service explorer/cards/icons, request wizard, contact form, FAQ explorer, fleet explorer, and area explorer.

## 3. Existing service catalogue to be retired/replaced

The seed command currently defines these 12 services:

| Existing service | Existing slug | Existing category |
|---|---|---|
| Light-Duty Towing | `light-duty-towing` | Towing |
| Medium-Duty Towing | `medium-duty-towing` | Towing |
| Heavy-Duty Towing | `heavy-duty-towing` | Towing |
| Roadside Assistance | `roadside-assistance` | Roadside |
| Accident Recovery | `accident-recovery` | Recovery |
| Vehicle Recovery | `vehicle-recovery` | Recovery |
| Flatbed Towing | `flatbed-towing` | Towing |
| Motorcycle Transportation | `motorcycle-transportation` | Transportation |
| RV Transportation | `rv-transportation` | Transportation |
| Equipment Transportation | `equipment-transportation` | Transportation |
| Heavy Equipment Transportation | `heavy-equipment-transportation` | Transportation |
| Container Transportation | `container-transportation` | Transportation |

These records are not all equivalent to the new SAM catalogue. Some concepts may overlap, but do not silently relabel or map old requests to new service meanings. The new catalogue should become the active public catalogue only after an explicit mapping and historical-data strategy is approved.

## 4. Exact new SAM Services Group service catalogue

Use the following catalogue as the source of truth. Preserve the wording and hierarchy unless the business owner approves a change.

### A. Roadside Assistance

1. Fuel Delivery
2. Tire Services
3. Battery Services
4. Lockouts

### B. Towing Services

1. Car and Medium-Duty Vehicle Towing (Flatbed)
2. Boats & Jet Skis Towing
3. Containers, Cargo & Utility Trailer Towing
4. Motorcycle Towing

### C. Transportation — up to 12,000 lb

1. Forklift
2. Bobcat
3. Tractors
4. Machinery
5. Stone & Slabs
6. Box & Sea Containers (up to 24 ft)

Do not add unsupported service types, weight limits, equipment capabilities, service areas, hours, prices, guarantees, or response-time claims.

## 5. Brand and business information

### Confirmed business identity supplied by the owner

- Business name: **SAM Services Group**
- Phone: **647-581-0088**
- Address: **642 Sheppard Ave East, Toronto, ON M2K 1B9**
- Main visual direction: blue.
- Reference website: https://samservicesgroup.com/

The owner has stated that the official logo has not yet been designed. Until an approved logo asset is supplied:

- Use the text wordmark “SAM Services Group”.
- Do not invent or generate an official logo.
- Keep the logo component modular so an approved asset can be added later.
- Do not show a broken image, blank logo box, “logo coming soon” message, or generic truck icon as a permanent logo.
- Use a professional blue-led palette with accessible contrast; exact color tokens should be centralized and approved during implementation.

The supplied phone and address are authoritative for this rebrand. Do not copy conflicting contact details from the reference site or existing demo seed data. No email address or business hours have been confirmed; do not invent them.

## 6. Files and areas likely requiring branding/content changes

This is the initial file-level impact inventory based on the repository tree and inspected source. Before implementation, search the full repository for remaining occurrences of Roadline/RoadLine, old phone/address/email, old service slugs, demo company names, old request prefixes, and old SEO text. The final implementation file list may expand based on those search results.

### High-confidence frontend files

- `frontend/app/layout.tsx` — document metadata, Open Graph/Twitter brand, theme color.
- `frontend/app/globals.css` — global colors, typography, theme tokens.
- `frontend/app/icon.svg` — browser/app icon; replace only with an approved neutral/text-based asset, not an invented official logo.
- `frontend/app/(site)/layout.tsx` — public site shell.
- `frontend/app/(site)/page.tsx` — homepage content and calls to action.
- `frontend/app/(site)/about/page.tsx` — company story and claims.
- `frontend/app/(site)/services/page.tsx` — service catalogue presentation.
- `frontend/app/(site)/services/[slug]/page.tsx` — service detail pages and metadata.
- `frontend/app/(site)/request/page.tsx` — request entry point.
- `frontend/app/(site)/contact/page.tsx` — contact details.
- `frontend/app/(site)/fleet/page.tsx` — fleet content; verify that every displayed vehicle/capability is actually offered.
- `frontend/app/(site)/service-areas/page.tsx` — remove unverified coverage claims; do not invent coverage.
- `frontend/app/(site)/faq/page.tsx` — replace obsolete service-specific FAQs.
- `frontend/app/(site)/privacy-policy/page.tsx` and `terms-and-conditions/page.tsx` — review business identity and legal statements; do not rewrite legal obligations without owner/legal review.
- `frontend/components/site/logo.tsx`
- `frontend/components/site/site-header.tsx`
- `frontend/components/site/site-footer.tsx`
- `frontend/components/services/services-explorer.tsx`
- `frontend/components/ui/service-card.tsx`
- `frontend/components/ui/service-icon.tsx`
- `frontend/components/forms/request-wizard.tsx`
- `frontend/components/forms/contact-form.tsx`
- `frontend/lib/content.ts`
- `frontend/lib/fallback.ts`
- `frontend/lib/types.ts` — only if the service/request contract needs extension.
- `frontend/app/sitemap.ts` — canonical service URLs and metadata.
- `frontend/app/robots.ts` — review canonical site configuration.
- `frontend/tests/bff.test.mjs` — only if API contract behavior changes.

Admin branding should also be reviewed in `frontend/components/admin/admin-shell.tsx`, admin pages, and any dashboard labels that currently expose the Roadline identity. Operational dashboard functionality should remain intact.

### High-confidence backend files

- `backend/apps/content/management/commands/seed_content.py` — company settings, active service seed data, service copy, FAQs, pages, demo content.
- `backend/apps/content/models.py` — CompanySettings and editable website content structures.
- `backend/apps/content/serializers.py`, `views.py`, `admin.py` — only where API/admin behavior must expose the new content.
- `backend/apps/services/models.py` — current category choices and service schema.
- `backend/apps/services/serializers.py`, `views.py`, `admin.py` — catalogue API and management.
- `backend/apps/requests/models.py` — request fields and relationships; extend only if service-specific intake data cannot be safely represented in existing fields.
- `backend/apps/requests/serializers.py` and `views.py` — request validation and API contract.
- `backend/apps/requests/services.py` — request creation/workflow service if new fields require persistence.
- `backend/config/settings.py` — only if brand/site configuration is currently hard-coded there; avoid unnecessary settings churn.
- `backend/tests/test_api.py`, `test_workflow.py`, `test_executive.py`, and relevant service/content tests — update/add coverage for the revised catalogue and request contract.

### Documentation/configuration requiring review

- `README.md`
- `CEO_DASHBOARD.md`
- `PRODUCTION_READINESS_AUDIT.md`
- `production.env.example`
- `backend/.env.example`
- `frontend/.env.example` if canonical site URL or brand-related public configuration needs changing.
- `docker-compose.yml` and `docker-compose.prod.yml` only if domain/environment configuration changes require it; do not change infrastructure merely for a visual rebrand.

Do not bulk-replace every occurrence of “Roadline”: internal package names, historical references, migration history, database identifiers, and audit records may need to remain unchanged.

## 7. Database and migration risks

### Main risk: historical request references

`ServiceRequest.service` uses `on_delete=PROTECT`. Deleting an old service referenced by any request will be blocked. Reusing an old service row for a semantically different SAM service would make historical requests appear to have requested a different service than they actually did.

### Related content

FAQs and testimonials have nullable service references using `SET_NULL`. Changing service slugs or deleting services can affect those links. Related-service many-to-many links also need deliberate rebuilding for the new active catalogue.

### Recommended preservation strategy

1. Take and verify a full PostgreSQL backup before any data migration.
2. Record current service rows (IDs, slugs, titles, category, active state) and counts of related requests, FAQs, testimonials, and related-service links.
3. Do not delete historical service rows.
4. Prefer marking obsolete services inactive and retaining their original title/slug/meaning for historical display.
5. Create new SAM service records with new stable slugs and IDs.
6. If a business-approved mapping is necessary, store an explicit mapping/audit record; do not silently rewrite old requests. A historical request should continue to display the original service that was selected.
7. Update FAQ/testimonial associations only when the content is still valid and the owner has confirmed its authenticity/consent. Do not convert sample testimonials into real endorsements.
8. Keep old slugs resolvable for historical/admin views where needed; public navigation and sitemap should expose only approved active services.
9. Test migrations on a disposable PostgreSQL copy with realistic linked data, including requests in every status, invoices, quotes, status history, FAQs, and testimonials.
10. Verify row counts and foreign-key integrity before and after migration; rehearse rollback/restore. Do not run a production migration as part of implementation or CI.

### Request form schema risk

The current request model has generic vehicle, pickup, destination, schedule, and customer fields. The new SAM services include non-vehicle cargo/equipment (for example stone/slabs, forklifts, machinery, and containers). The existing vehicle-only form may not capture the information dispatch needs.

Before adding fields, define a per-service intake matrix. Potential fields to evaluate include equipment/cargo type, approximate weight (with explicit maximum policy), dimensions, loading/unloading requirements, pickup/delivery site access, and special handling notes. Do not assume that every field is required for every service. Prefer validated structured fields where they are operationally necessary, while retaining a general notes field. Any new persisted fields require serializer, API, admin-detail, export/report, and migration review.

## 8. Frontend implementation plan

1. Centralize brand tokens (blue palette, neutrals, focus/hover states, typography) and apply consistently to public and admin shells.
2. Replace visible Roadline identity with “SAM Services Group” in header, footer, metadata, page titles, contact blocks, forms, and admin shell where appropriate.
3. Keep the logo component text-based and swappable; wait for an official logo asset.
4. Rebuild homepage sections around the three exact service categories, with clear calls to request service or call the supplied phone number.
5. Replace the old 12-service navigation/catalogue with the exact SAM catalogue. Use stable new slugs and accessible service cards/icons.
6. Rework service detail pages and fallback content so backend outage does not reveal old Roadline service copy.
7. Rework request wizard service selection and conditional fields using the approved intake matrix. Preserve validation, idempotency, consent, request receipt, and tracking behavior.
8. Update contact page/footer with the supplied phone and Toronto address. Do not display an unconfirmed email or hours.
9. Review fleet, service-area, FAQ, about, and legal pages for stale or unsupported claims.
10. Update SEO metadata, Open Graph, sitemap, and favicon/app icon consistently. Do not use the official-logo slot until an approved asset exists.
11. Keep admin workflow, authentication, request tracking, executive reporting, and privacy protections functionally unchanged unless a separately approved requirement demands changes.

## 9. Backend implementation plan

1. Confirm the final service/category data model and stable slugs before writing migrations.
2. Decide whether existing `Service.Category` values can represent the three SAM categories cleanly. If changing choices, preserve stored values and build a data migration with explicit forward/reverse behavior; do not casually rename database values.
3. Update the idempotent seed command so it creates/updates the SAM catalogue without deleting historical rows. Ensure repeated runs are safe.
4. Configure `CompanySettings` with only confirmed business information. Keep email/hours blank until verified; do not set `is_configured` true unless all required settings are actually verified.
5. Extend request serializer/model/service logic only after the service-specific intake matrix is approved.
6. Ensure public service API returns only active SAM services while admin/history APIs can still resolve inactive legacy service records.
7. Update admin labels/forms so staff can distinguish current SAM services from legacy historical services.
8. Preserve request status transitions, assignment locks, invoicing, notifications, OTP tracking, audit logs, executive metrics, and CSV privacy.
9. Update OpenAPI schema and API documentation for any changed request payload.
10. Add data migration tests and seed idempotency tests before rollout.

## 10. Required tests and verification

### Backend

- New catalogue seed creates exactly the approved active SAM services and is idempotent.
- Legacy services are retained and can still be displayed on historical requests.
- A legacy service referenced by requests is not deleted or repurposed.
- Service API exposes only active approved catalogue entries publicly.
- Request creation accepts each valid new service and rejects inactive/unknown slugs.
- Service-specific conditional fields validate correctly (required, optional, bounds, and invalid combinations).
- Existing request workflow, status history, assignment, quote/invoice, and tracking tests continue to pass.
- Existing customer privacy, OTP, throttling, permissions, executive reporting, CSV export, and audit tests remain green.
- Migration test on PostgreSQL with linked historical records verifies row counts, foreign keys, and preserved service identity.
- `python manage.py check`, `makemigrations --check --dry-run`, and full backend test suite pass.

### Frontend

- Brand identity, phone, and address appear correctly in all public layouts and responsive breakpoints.
- No stale Roadline marketing identity, old phone/address, or obsolete service slug remains in active public UI.
- Exactly the approved service groups/items appear in catalogue and request selection.
- Every service card/detail route loads and has valid metadata.
- Request wizard conditionally renders the right fields and submits payloads accepted by the backend.
- Validation, consent, idempotency, receipt, tracking, and contact form behavior remain correct.
- Fallback content matches SAM and does not show obsolete service catalogue.
- Admin navigation and dashboards remain usable and role-protected.
- ESLint, TypeScript, BFF tests, and production build pass.

### Release and operational verification

- Review final diff for unintended changes.
- Run full CI on PostgreSQL and Redis.
- Rehearse database migration and backup restore on staging/disposable data.
- Verify SMTP/notification configuration separately; do not claim email delivery works without a real test.
- Verify canonical domain, HTTPS, metadata, sitemap, robots, and redirects before launch.
- No production migration, deployment, commit to an alternate branch, or destructive data operation without explicit approval.

## 11. Recommended implementation phases

| Phase | Scope | Exit criteria |
|---|---|---|
| 1 — Inspection and plan | This document only | Owner reviews and approves plan |
| 2 — Brand/content specification | Confirm copy, colors, slug list, contact details, service intake matrix, legal/coverage statements | Written owner approval; no code changes yet |
| 3 — Data model and migration design | Finalize categories, legacy retention, new slugs, field schema, migration/rollback strategy | Migration design reviewed against a PostgreSQL copy |
| 4 — Backend catalogue and intake | Seed SAM catalogue, API/serializer/model changes, admin/history compatibility | Backend tests and migration rehearsal pass |
| 5 — Frontend rebrand | Design tokens, wordmark, public pages, catalogue, request wizard, contact, SEO | Responsive and accessibility checks pass |
| 6 — Admin and reporting alignment | Staff labels, service filters, dashboards/exports where required | Existing workflow and role tests pass |
| 7 — Full regression and staging | Full CI, PostgreSQL/Redis runtime, backup/restore, SMTP, staging acceptance | All release gates documented |
| 8 — Production rollout | Approved backup, controlled migration, deployment, smoke checks | Owner authorizes launch and verifies live site |

## 12. Explicit non-goals and safeguards

- No official logo creation in this phase or implementation without owner-provided approved artwork.
- No deletion of historical requests, service rows, invoices, quotes, status history, customers, drivers, or audit data.
- No silent semantic remapping of legacy services.
- No invented email, hours, prices, guarantees, 24/7 claims, coverage, or operational capabilities.
- No redesign of authentication/security controls or workflow behavior solely for visual reasons.
- No production database access, production migration, deployment, or destructive command during the rebrand work without separate explicit approval.
- No commit or push beyond the creation of this planning document unless separately authorized.

## 13. Phase 1 completion status

- [x] Inspected repository structure and current branch head.
- [x] Inspected README and architecture overview.
- [x] Inspected Django service/request/content models and key API serializers/views.
- [x] Inspected service seed catalogue and migrations.
- [x] Inspected public route tree, branding components, service explorer, request wizard, and frontend package configuration.
- [x] Identified data-preservation and request-schema risks.
- [x] Created this plan.
- [ ] Owner approval pending.

**Stop condition:** Phase 1 ends here. No implementation should begin until the owner reviews and approves this plan.
