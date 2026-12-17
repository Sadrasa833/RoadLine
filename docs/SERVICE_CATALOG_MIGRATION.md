# SAM Services Group — Service Catalog & Legacy Data Migration

This document describes the exact active service catalog, how the Roadline-era
data was migrated to the SAM Services Group identity, every legacy mapping
decision, and the disposable-PostgreSQL rehearsal that proved the migrations
forward, backward, and idempotent. It is the operational companion to
`README.md` and `PRODUCTION_READINESS_AUDIT.md`.

## 1. Catalog source of truth

| Layer | File | Role |
| --- | --- | --- |
| Backend | `backend/apps/services/catalog.py` | Single source of truth: categories, the 14 services, conditional detail-field specs and choices, validation, page copy, FAQs, legacy helpers |
| Frontend | `frontend/lib/catalog.ts` | Mirrors the same slugs, categories, choice arrays, and validators for the request wizard, pages, and Node tests |
| Tests | `backend/tests/test_catalog.py`, `frontend/tests/catalog.test.mjs` | Enforce exactness and reject drift/old slugs/old branding |

### 1.1 The exact active catalog (3 categories, 14 services)

| Category key | Category label | Services (slug → title) |
| --- | --- | --- |
| `roadside_assistance` | Roadside Assistance | `fuel-delivery` → Fuel Delivery; `tire-services` → Tire Services; `battery-services` → Battery Services; `lockouts` → Lockouts |
| `towing` | Towing Services | `car-medium-duty-towing-flatbed` → Car and Medium-Duty Vehicle Towing (Flatbed); `boats-jet-skis-towing` → Boats & Jet Skis Towing; `containers-cargo-utility-trailer-towing` → Containers, Cargo & Utility Trailer Towing; `motorcycle-towing` → Motorcycle Towing |
| `transportation` | Transportation (description: “Transportation services up to 12,000 lb.”) | `forklift` → Forklift; `bobcat` → Bobcat; `tractors` → Tractors; `machinery` → Machinery; `stone-slabs` → Stone & Slabs; `box-sea-containers` → Box & Sea Containers (up to 24 ft) |

No other category or service slug is selectable for a new public request,
visible in public API listings, offered in admin filters for new work, or
referenced by seed data, reports, or docs. The model category choices are
exactly: `roadside_assistance`, `towing`, `transportation`, `legacy`
(`legacy` exists only as a history bucket for retained rows).

### 1.2 Conditional request details

Each service declares its own `detail_fields` (label, type, choices,
required/optional, max length) plus `requires_vehicle_type` and
`requires_destination` flags. Examples: fuel type for Fuel Delivery; tire
issue/position for Tire Services; battery issue for Battery Services; vehicle
dimensions for flatbed towing; watercraft type/length and trailer inclusion
for Boats & Jet Skis; load type/dimensions/weight for trailer towing;
equipment dimensions/weight/operational status for the six Transportation
services (containers capped at 24 ft). Destination is required only for
services that need it (with a “destination unknown” escape hatch), vehicle
type only when the service asks for it. Irrelevant fields are rejected by
both `validateServiceDetails` (frontend) and the backend serializer. There is
no pricing engine and no automatic quote: price-related copy always says
pricing is confirmed by dispatch.

## 2. What the rebrand migrations changed

| Migration | Type | Effect |
| --- | --- | --- |
| `services/0002_service_is_legacy_alter_service_category.py` | Schema | Adds `Service.is_legacy` (indexed boolean, default `False`) and narrows `Service.category` choices to the 3 active keys plus `legacy` |
| `services/0003_migrate_sam_catalog.py` | Data | Retires every non-catalog service (legacy/inactive/`legacy` category, never deleted) and creates/updates the exact 14 catalog services with SAM copy, benefits, process steps, price note, SEO, and related-service links |
| `requests/0004_servicerequest_service_details.py` | Schema | Adds `ServiceRequest.service_details` JSON field (default `{}`) for conditional service details; all pre-existing request fields are kept for history |
| `content/0002_companysettings_postal_code_and_more.py` | Schema | Adds `CompanySettings.street_address` and `postal_code`, sets `city`/`region` defaults (Toronto, Ontario) and the SAM company-name/request-prefix defaults |
| `content/0003_migrate_sam_settings.py` | Data | Replaces known old demo contact values with the supplied SAM facts (name, `647-581-0088`, `642 Sheppard Ave East, Toronto, ON M2K 1B9`), clears unknown/old demo values (email, hours, emergency phone, notification emails, sample schedule, old service-region text), sets request prefix `SAM`, and preserves operator-entered custom values |

Request references use the `SAM` prefix going forward
(`SAM-2026-XXXXXXXXXX`). Historical references such as `RDL-2026-…` remain
stored, unique, and readable; nothing renames them.

## 3. Legacy mapping decisions

**Golden rule: no historical request, invoice, audit row, or service row is
deleted, rewritten, or silently remapped to a different service.**

1. **Old services are retired, not deleted.** Any `Service` row whose slug is
   not in the 14-service catalog (the 12 Roadline demo slugs below plus any
   custom services) is set `is_active=False`, `is_legacy=True`,
   `category="legacy"`, `featured=False`. Titles, copy, and slugs are
   untouched, so old requests/invoices still resolve to the exact service
   title they were created with.
2. **The 12 known Roadline demo slugs** (all become legacy/inactive as above;
   their original categories are recorded only for reverse migration):

   | Old slug | Old category |
   | --- | --- |
   | `light-duty-towing` | towing |
   | `medium-duty-towing` | towing |
   | `heavy-duty-towing` | towing |
   | `roadside-assistance` | roadside |
   | `accident-recovery` | recovery |
   | `vehicle-recovery` | recovery |
   | `flatbed-towing` | towing |
   | `motorcycle-transportation` | transport |
   | `rv-transportation` | transport |
   | `equipment-transportation` | transport |
   | `heavy-equipment-transportation` | transport |
   | `container-transportation` | transport |

3. **Requests are never remapped.** `ServiceRequest.service_id` keeps pointing
   at the same row. The admin request list/detail show the legacy badge and
   the original service title, and legacy services cannot be chosen for new
   requests even if someone reactivates them (the create serializer only
   accepts `slug ∈ catalog ∧ is_active ∧ ¬is_legacy`).
4. **Financial history is untouched.** Invoice numbers, totals, statuses, and
   dates are unchanged. Executive/revenue reporting attributes paid invoice
   revenue through the request's service; rows whose service is legacy (or
   missing) are grouped under the explicit **“Legacy / uncategorized”**
   bucket instead of being dropped or reassigned to a catalog category.
5. **Fleet.** Pre-rebrand sample units (`DEMO-*` outside the SAM sample set)
   are retained but deactivated by `seed_content` (`is_active=False`), and
   vehicle categories that only contain retired sample units are deactivated,
   so old fleet groupings leave public pages and filters while historical
   `assigned_vehicle` references stay valid.
6. **FAQs.** FAQs attached to retired services are unpublished by the seed and
   additionally filtered out of the public FAQ API by the
   `service.is_active ∧ ¬service.is_legacy ∧ slug ∈ catalog` predicate.
   Old general FAQs are unpublished; the published set contains only current
   SAM copy.
7. **Company settings.** Known old demo values (sample name, `(416) 555-0147`,
   `1-800-555-0199`, `dispatch@roadline.example`, `RDL` prefix, “24-hour
   dispatch”/“Sample schedule” hours, old service-region text) are replaced or
   cleared. Values the business has not supplied (email, hours, social links,
   notification mailboxes) stay blank — never invented. Operator-entered
   custom values are preserved by both the migration and re-seeding.
8. **Seed data is idempotent and history-safe.** `seed_content` upserts the 14
   catalog services and SAM content, retires old sample fleet rows, and never
   deletes `Service` rows referenced by requests.

## 4. Rehearsal on disposable PostgreSQL (actual results)

Run on 2026-12-17 against a local PostgreSQL 17 server, using a disposable
database cloned from the pre-rebrand database
(`CREATE DATABASE sam_migration_rehearsal TEMPLATE roadline_towing`), then
dropped. The clone was at the pre-rebrand schema (`services 0001`,
`content 0001`, `requests 0003`) with 12 old services, old Roadline settings,
old sample fleet, and old FAQs.

**Fixture rows inserted before migrating** (raw SQL, simulating real history):

- 1 custom non-catalog service (`historical-custom-service`).
- 3 historical requests with `RDL-…` references: completed heavy-duty tow
  (final price 650.00), completed accident recovery (275.00, destination
  unknown), completed RV transport (400.00, no invoice).
- 2 paid CAD invoices (`RDL-INV-0001` 650.00 paid 2026-12-10,
  `RDL-INV-0002` 275.00 paid 2026-12-11).
- A custom operator `social_links` value to prove settings are not clobbered.

**Steps and results (all commands exit code 0):**

| Step | Result |
| --- | --- |
| `manage.py migrate` (5 new migrations) | PASS — `content.0002`, `content.0003`, `requests.0004`, `services.0002`, `services.0003` applied |
| Post-migration verification (26 checks) | PASS — exactly 14 active services matching the catalog, split 4/4/6 across the 3 categories; all 13 old/custom rows retained as legacy+inactive with original titles; 3 historical requests keep their service FKs, titles, prices, completion timestamps, `RDL-` references, and `service_details={}`; both invoices retain totals/dates/status; collected revenue still 925.00; completed job value still 1325.00; paid revenue groups under `Legacy / uncategorized`; settings show SAM name/phone/address, blank email/hours/emergency/notification emails, prefix `SAM`, custom social link preserved |
| `manage.py seed_content` ×2 | PASS — idempotent: 14 catalog services, 3 sample fleet units, 6 pre-rebrand sample units retired, 4 pre-rebrand vehicle categories deactivated, legal pages upserted; second run changes no counts |
| Post-seed verification (69 checks including the forward baseline) | PASS — adds fleet checks (only the 3 SAM sample units active; only `flatbed`/`roadside-support`/`transport` categories active) and FAQ hygiene (no published FAQ contains old-brand terms; no published FAQ attached to a legacy service) |
| Reverse data migrations (`migrate services 0002`, `migrate content 0002`) | PASS — the 12 known old services return to their original categories and active state; the custom service stays retired (documented limitation); SAM catalog rows become legacy/inactive; settings revert to the pre-rebrand sample name/old phone/`RDL` prefix; revenue for the `towing` legacy service groups under `towing`, while the non-catalog `recovery` category is shown under `Legacy / uncategorized`; all history/finance checks still pass |
| Re-apply data migrations | PASS — full forward state restored, including `company_name = SAM Services Group` (see finding below) |
| Full schema reverse (`requests 0003`, `content 0001`, `services 0001`) then full `migrate` + `seed_content` | PASS — complete reverse of all 5 new migrations and clean re-application; 25 forward checks plus the post-seed fleet/FAQ hygiene checks pass again |
| Fresh install (`CREATE DATABASE sam_services` → `migrate` → `seed_content` → `check` → `makemigrations --check --dry-run`) | PASS — 14 active services, SAM contact facts, 3 active sample vehicles, no system-check issues, no migration drift |
| Cleanup | `DROP DATABASE sam_migration_rehearsal` executed; local pre-rebrand database untouched |

The full rehearsal ran 286 assertions across the forward, seed, reverse,
re-apply, full-schema reverse, and final verification phases; all passed.

**Findings fixed during the rehearsal:**

1. `content/0003_migrate_sam_settings.py` forwards now also accept the
   `Roadline Towing & Transport (Sample)` company name that the migration's own
   reverse writes. Without this, a reverse → re-apply round trip would have
   left the old sample company name in place. (Rehearsal bug, fixed and
   re-verified.)
2. `seed_content` no longer blanks operator-entered `email`,
   `emergency_phone`, `hours`, `social_links`, or `notification_emails` on
   re-seed; it clears only empty values or known old demo values.
3. `seed_content` now retires pre-rebrand `DEMO-*` fleet units and deactivates
   their vehicle categories. Previously they stayed active and — because
   production hides `is_demo=True` rows — the old units would have been the
   only fleet visible in a production build.

## 5. Deployment runbook

1. **Back up PostgreSQL** (`pg_dump`) before migrating. Verify the dump
   restores into a scratch database.
2. Apply migrations: `python manage.py migrate`.
3. Seed/refresh SAM content (idempotent, safe to re-run):
   `python manage.py seed_content`. The command refuses to run when
   `DEBUG=False` and `DEMO_CONTENT_ENABLED=false`, because it also creates
   clearly labelled sample fleet/driver records. In development it runs
   directly. For production, either enter content through the admin, or run
   the seed during a maintenance window with `DEMO_CONTENT_ENABLED=true` and
   set it back to `false` immediately afterwards (sample rows are then hidden
   from the public API).
4. Verify with the smoke queries:

   ```sql
   SELECT count(*) FROM services_service WHERE is_active AND NOT is_legacy; -- 14
   SELECT category, count(*) FROM services_service WHERE is_active AND NOT is_legacy
     GROUP BY category;                                                     -- 4 / 4 / 6
   SELECT count(*) FROM services_service WHERE is_legacy;                   -- all retired rows
   SELECT company_name, primary_phone, street_address, city, region, postal_code,
          request_prefix FROM content_companysettings;
   ```

5. Spot-check history: open an old request in `/admin/requests` and confirm
   the original service title, legacy badge, invoices, and totals.

**Rollback guidance:**

- Data migrations reverse cleanly (`migrate services 0002`,
  `migrate content 0002`), restoring old service categories/active flags and
  the pre-rebrand company name/phone/prefix — rehearsed above. Custom
  non-catalog services remain retired after a reverse (by design), and other
  settings copy (tagline, hero text, description) stays as SAM content; the
  supported direction is forward.
- Do **not** reverse `requests.0004` on a live database: it drops
  `service_details` and would discard conditional data collected from new
  requests. Roll that one back only from a backup.
- `services.0002` reverse drops `is_legacy`; run it only as part of a full
  pre-rebrand schema rollback, again from a rehearsed backup.

## 6. Known limitations

- A reverse of `services.0003` restores only the 12 documented old slugs;
  custom services created after the rebrand stay `legacy` (they have no
  pre-rebrand state to return to).
- A reverse of `content.0003` restores name/phone/prefix/address fields only;
  it does not resurrect old marketing copy or demo hours.
- The catalog itself has no email, hours, pricing, coverage, ratings,
  certifications, or logo because none were supplied; those fields remain
  blank until an operator enters verified values.
