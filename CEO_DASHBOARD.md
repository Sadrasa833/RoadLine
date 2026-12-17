# Executive Dashboard

The executive dashboard is a role-restricted reporting workspace for company
leadership. It is available at `/admin/executive` for `admin` and `executive`
users. It reports only values that can be derived from stored records. Metrics
that the schema cannot support are disclosed as unavailable rather than
estimated.

## Routes and access

| Route | Access | Purpose |
| --- | --- | --- |
| `/admin/executive` | Executive or admin | Dashboard, filters, insights, report, and CSV export |
| `GET /api/v1/admin/executive/dashboard/` | Executive or admin | Full dashboard payload |
| `GET /api/v1/admin/executive/report/` | Executive or admin | Paginated request-level report |
| `GET /api/v1/admin/executive/report/export/` | Executive or admin | Audited CSV summary and detailed rows |

Permissions are enforced server-side by `IsExecutiveStaff`. The executive role
cannot access operations APIs. Login redirects executives to the executive
workspace, and the admin shell hides operations navigation from them.

To create an executive account:

```powershell
cd backend
.venv\Scripts\python.exe manage.py shell -c "from apps.accounts.models import User; User.objects.create_user(email='executive@example.com', password='<strong-password>', first_name='Executive', last_name='User', role=User.Role.EXECUTIVE, is_staff=True)"
```

## Date ranges and comparison

Supported presets are `today`, `7d`, `30d`, `90d`, `month`, `year`, and `ytd`.
A custom `start_date`/`end_date` range is also supported. Custom ranges must
include both dates, cannot end in the future, and cannot exceed five years.

Request timestamps use local day boundaries in the configured Django timezone
(`America/Toronto` by default). Invoice `issued_on`, `paid_on`, and `due_on`
are calendar dates.

Comparison periods:

- Today compares with yesterday.
- 7, 30, and 90 days compare with the immediately preceding equal-length span.
- Month to date compares with the same day span in the previous month.
- Year to date compares with the same date span in the previous year.
- Custom ranges compare with the immediately preceding equal-length span.

Optional filters are service slug and pickup city; the service dropdown lists
only active SAM catalog services and labels each with its category (Roadside
Assistance, Towing Services, or Transportation). Filters apply to request,
invoice, customer, and job-count metrics. Fleet and driver availability are
company-wide snapshots of all active records; filters only change their job
counts. The API labels these sections with `availability_scope=company_wide`
and a note, and the dashboard displays that note.

## Metric definitions

### Money and revenue

All financial totals are CAD only. Non-CAD invoices are excluded and reported
as a data-quality warning.

| Metric | Definition |
| --- | --- |
| Collected revenue | Sum of `Invoice.total` for PAID CAD invoices whose `paid_on` falls in the selected period. |
| Paid invoice count | Count of those paid CAD invoices. |
| Average order value | Collected revenue divided by paid invoice count. Null when there are no paid invoices. |
| Completed job value | Sum of `ServiceRequest.final_price` for requests completed in the period, CAD only. This is recorded job value, not collected cash. |
| Average completed job value | Completed job value divided by completed jobs that have a CAD final price. |
| Outstanding receivables | Open issued CAD invoices issued on or before the snapshot and not paid by that date. Draft and void invoices are excluded, as are PAID invoices missing `paid_on`. A PAID invoice with a `paid_on` after a historical snapshot was still outstanding at that snapshot. |
| Overdue receivables | Outstanding invoices with a due date before the snapshot. A due date equal to the snapshot is not overdue. |
| Invoice aging | Outstanding invoice totals at period end: not due (no due date or due on/after period end), 1-30, 31-60, 61-90 days past due, and over 90 days (91+). PAID invoices missing `paid_on` are excluded. |
| Accepted quote value | Latest accepted quote per request created in the period, CAD only. |
| Open quote value | Latest sent quote on currently open requests, CAD only. |
| Estimated open pipeline | Sum of `estimated_price` on currently open CAD requests. |
| Revenue by category | Paid CAD invoice revenue grouped by the request's service category: Roadside Assistance, Towing Services, or Transportation. Rows whose service is legacy, inactive, or no longer in the active catalog are grouped under **Legacy / uncategorized** instead of being dropped or reassigned. Exposed as `financial.revenue_by_category` with `category`, `category_label`, `revenue`, `share`, and `invoices`. |
| Revenue by service/city | Paid invoice revenue attributed through the request service title and pickup city, each row carrying its category and legacy flag. |

Quotes, estimates, invoice drafts, and outstanding amounts are never included
in collected revenue. Completed job value is never described as cash.

Invoice payments are represented by invoice status and `paid_on`; there is no
partial-payment ledger. A PAID invoice contributes its full total to collected
revenue when `paid_on` falls in the period, and an ISSUED invoice contributes
its full total to outstanding receivables. A PAID invoice with no `paid_on`
date is excluded from both receivables and period revenue; it is counted in
coverage and surfaced as a `missing_paid_on` warning.

### Operations

| Metric | Definition |
| --- | --- |
| Requests created | Requests whose `created_at` falls in the period. |
| Completed jobs | Requests whose `completed_at` falls in the period. |
| Conversion rate | Distinct requests created in the period that reached CONFIRMED during the period, divided by requests created in the period. |
| Cancellation rate | Requests created in the period with `cancelled_at` before the period end, divided by requests created in the period. |
| Cycle times | Averages derived from `RequestStatusHistory` timestamps: request-to-confirmation, confirmation-to-assignment, and request-to-completion. |
| Active jobs | Current requests in confirmed, driver assigned, en route, or in progress status. |
| Awaiting review | Current NEW plus PENDING_REVIEW requests. |
| Awaiting confirmation | Current QUOTED requests. |
| Awaiting driver | Current CONFIRMED requests without a driver assignment. |
| At-risk work | Open requests with a past scheduled date, confirmed requests unassigned for over 24 hours, or review-stage requests older than 24 hours. |

### Fleet and drivers

Fleet utilization is the current share of active vehicles marked ON_JOB. Driver
utilization is the current share of active drivers marked ON_JOB. These are
availability snapshots, not time-weighted utilization.

Driver workload is assignment-based: active jobs and completed jobs attached to
the driver. No shift, hours-worked, distance, or telematics data exists.

### Customers

Only requests linked to a `Customer` profile are included in retention metrics.

| Metric | Definition |
| --- | --- |
| Active customers | Distinct linked customers with a request created in the period. |
| New customers | Active customers with no prior request before the period start. |
| Returning customers | Active customers with a prior request before the period start. |
| Retention rate | Current-period active customers that were also active in the comparison period, divided by comparison-period active customers. Null when there was no prior active cohort. |
| Repeat booking rate | Active customers with two or more requests in the period, divided by active customers. |
| Top customers | Top five customers by paid CAD revenue, labelled by company name or masked personal name. |

Top-customer reporting never exposes email addresses or phone numbers.

## Signals, alerts, and data quality

Signals are deterministic rules, not forecasts:

- Collected revenue changed by at least 10% versus comparison.
- Completed job volume changed by at least 10% versus comparison.
- Conversion changed by at least 5 percentage points.
- Cohort cancellation reached at least 20%.
- No activity exists in the selected period.

Alerts are raised for overdue invoices, confirmed jobs unassigned for over 24
hours, past scheduled dates on open jobs, and invoice coverage below 80%.

Data-quality warnings cover missing final prices, paid invoices without a paid
date, requests without a customer link, and non-CAD invoices. The dashboard also
lists metrics that cannot be supported by the schema:

- Customer satisfaction or surveys.
- True on-time performance against the scheduled time window.
- Refunds, credit notes, and invoice adjustments.
- Driver hours, efficiency, distance, and telematics.
- Historical time-weighted vehicle utilization.
- Profit, COGS, payroll, and tax liabilities.

## Report and CSV export

The request-level report supports:

- `basis=created` or `basis=completed`.
- Optional request status.
- Service and city filters (service options are labelled with their category).
- Standard page and page-size parameters; the UI requests 10 rows per page.

CSV exports contain a summary, revenue mix by category (including the
**Legacy / uncategorized** bucket) and by service, aging buckets, and
detailed request rows with a Category column. They exclude customer names,
email addresses, phone numbers, and internal notes. Exports are limited to
10,000 rows. Each export writes an
`ExecutiveAuditEvent` with the actor, client IP, period, filters, basis, status,
and row count. If the audit event cannot be persisted, the export fails closed
with `503 AUDIT_UNAVAILABLE` and no CSV is returned.

## Caching

The dashboard does not add a separate cache layer. Current queries use indexed
invoice/status fields and request timestamps, and the dashboard must reflect
permission-scoped, up-to-date operational data. Invoice aging is computed with
one database aggregate using filtered `Count`/`Sum` expressions rather than
loading invoice rows into Python. Add targeted short-lived caching only after
profiling real production query volume; any cache must include the user's role
and filter/period dimensions in its key.

## Verification

```powershell
cd backend
.venv\Scripts\python.exe -m pytest tests\test_executive.py -q
.venv\Scripts\python.exe -m pytest -q
.venv\Scripts\python.exe -m ruff check apps\executive tests\test_executive.py
```

```powershell
cd frontend
npm.cmd run test:bff
npm.cmd run lint
npx.cmd tsc --noEmit
npm.cmd run build
```
