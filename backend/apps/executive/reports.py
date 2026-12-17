"""Detailed report query and CSV export for executive users."""
from __future__ import annotations

import csv
import io
from decimal import Decimal

from django.db.models import DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.http import HttpResponse
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.requests.models import Invoice, ServiceRequest

from .dashboard import CURRENCY, build_dashboard
from .periods import (
    apply_request_filters,
    local_bounds,
    parse_period,
    resolve_filters,
)
from .serializers import ExecutiveReportRowSerializer

MAX_REPORT_ROWS = 10000
MONEY_FIELD = DecimalField(max_digits=12, decimal_places=2)
FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _csv_safe(value):
    if isinstance(value, str) and value.startswith(FORMULA_PREFIXES):
        return f"'{value}"
    return value


def report_parameters(params) -> tuple:
    period = parse_period(params)
    filters = resolve_filters(params)
    basis = (params.get("basis") or "created").strip().lower()
    if basis not in {"created", "completed"}:
        raise ValidationError({"basis": "Choose created or completed."})
    status_filter = (params.get("status") or "").strip()
    if status_filter and status_filter not in dict(ServiceRequest.Status.choices):
        raise ValidationError({"status": "Choose a valid request status."})
    return period, filters, basis, status_filter


def report_queryset(params):
    period, filters, basis, status_filter = report_parameters(params)
    start, end = local_bounds(period.start, period.end)
    queryset = apply_request_filters(
        ServiceRequest.objects.select_related("service"), filters
    )
    if basis == "completed":
        queryset = queryset.filter(
            completed_at__gte=start,
            completed_at__lt=end,
        ).order_by("-completed_at", "-created_at")
    else:
        queryset = queryset.filter(
            created_at__gte=start,
            created_at__lt=end,
        ).order_by("-created_at")
    if status_filter:
        queryset = queryset.filter(status=status_filter)

    queryset = queryset.annotate(
        paid_total=Coalesce(
            Sum(
                "invoices__total",
                filter=Q(
                    invoices__status=Invoice.Status.PAID,
                    invoices__currency=CURRENCY,
                ),
            ),
            Value(Decimal("0.00")),
            output_field=MONEY_FIELD,
        ),
        outstanding_total=Coalesce(
            Sum(
                "invoices__total",
                filter=Q(
                    invoices__status=Invoice.Status.ISSUED,
                    invoices__currency=CURRENCY,
                ),
            ),
            Value(Decimal("0.00")),
            output_field=MONEY_FIELD,
        ),
    )
    return queryset, period, filters, basis, status_filter


def _metric_row(writer, label, metric, rate=False):
    if metric is None:
        writer.writerow([label, "", "", "", ""])
        return
    if "current_hours" in metric:
        writer.writerow(
            [
                label,
                metric["current_hours"],
                metric["previous_hours"],
                metric["change_hours"],
                metric["change_pct"],
            ]
        )
        return
    current = metric.get("current", "")
    previous = metric.get("previous", "")
    change = metric.get("change", "")
    change_pct = metric.get("change_pct", "")
    if "change_pp" in metric:
        change = metric["change_pp"]
        change_pct = ""
    if rate:
        for key in ("current", "previous", "change"):
            if metric.get(key) is not None:
                metric[key] = f"{metric[key]}%"
        current, previous, change = (
            metric.get("current", ""),
            metric.get("previous", ""),
            metric.get("change", ""),
        )
    writer.writerow([label, current, previous, change, change_pct])


def export_report_csv(params) -> HttpResponse:
    dashboard = build_dashboard(params)
    queryset, period, filters, basis, status_filter = report_queryset(params)
    row_count = queryset.count()
    if row_count > MAX_REPORT_ROWS:
        raise ValidationError(
            {
                "range": (
                    f"This export contains {row_count} rows. Export at most "
                    f"{MAX_REPORT_ROWS} rows at a time by narrowing the period "
                    "or filters."
                )
            }
        )

    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(["SAM Services Group executive report"])
    writer.writerow(["Generated at", timezone.now().isoformat()])
    writer.writerow(["Period", dashboard["period"]["label"]])
    writer.writerow(
        [
            "Period start",
            dashboard["period"]["start"],
            "Period end",
            dashboard["period"]["end"],
        ]
    )
    writer.writerow(
        [
            "Comparison",
            dashboard["period"]["comparison_label"],
            "Currency",
            CURRENCY,
        ]
    )
    writer.writerow(
        [
            "Service filter",
            _csv_safe(filters.get("service") or "All services"),
            "Pickup city filter",
            _csv_safe(filters.get("city") or "All cities"),
        ]
    )
    writer.writerow(["Report basis", basis, "Status filter", status_filter or "All"])
    writer.writerow([])
    writer.writerow(["Summary metric", "Current", "Previous", "Change", "Change %"])
    _metric_row(
        writer,
        "Collected revenue",
        dashboard["overview"]["collected_revenue"],
    )
    _metric_row(
        writer,
        "Completed job value",
        dashboard["overview"]["completed_job_value"],
    )
    _metric_row(
        writer,
        "Completed jobs",
        dashboard["overview"]["completed_jobs"],
    )
    _metric_row(
        writer,
        "Requests created",
        dashboard["overview"]["requests"],
    )
    _metric_row(
        writer,
        "Average order value",
        dashboard["overview"]["average_order_value"],
    )
    _metric_row(
        writer,
        "Average completed job value",
        dashboard["overview"]["average_completed_job_value"],
    )
    _metric_row(
        writer,
        "Conversion rate",
        dashboard["overview"]["conversion_rate"],
        rate=True,
    )
    _metric_row(
        writer,
        "Cancellation rate",
        dashboard["overview"]["cancellation_rate"],
        rate=True,
    )
    _metric_row(
        writer,
        "Outstanding receivables",
        dashboard["overview"]["outstanding_receivables"],
    )
    writer.writerow([])
    writer.writerow(["Revenue by category", "Revenue", "Share %", "Invoices"])
    for row in dashboard["financial"]["revenue_by_category"]:
        writer.writerow(
            [
                _csv_safe(row["category_label"]),
                row["revenue"],
                row["share"],
                row["invoices"],
            ]
        )
    writer.writerow([])
    writer.writerow(["Revenue by service", "Category", "Revenue", "Share %", "Invoices"])
    for row in dashboard["financial"]["revenue_by_service"]:
        writer.writerow(
            [
                _csv_safe(row["service"]),
                _csv_safe(row["category_label"]),
                row["revenue"],
                row["share"],
                row["invoices"],
            ]
        )
    writer.writerow([])
    writer.writerow(["Revenue by pickup city", "Revenue", "Share %", "Invoices"])
    for row in dashboard["financial"]["revenue_by_city"]:
        writer.writerow(
            [
                _csv_safe(row["city"]),
                row["revenue"],
                row["share"],
                row["invoices"],
            ]
        )
    writer.writerow([])
    writer.writerow(["Outstanding invoice aging", "Count", "Total"])
    for row in dashboard["financial"]["invoice_aging"]:
        writer.writerow([row["label"], row["count"], row["total"]])
    writer.writerow([])
    writer.writerow(
        [
            "Reference",
            "Created",
            "Scheduled",
            "Completed",
            "Status",
            "Service",
            "Category",
            "Pickup city",
            "Final price",
            "Currency",
            "Paid invoice total",
            "Outstanding invoice total",
            "Invoice state",
        ]
    )
    serializer = ExecutiveReportRowSerializer(queryset, many=True)
    for row in serializer.data:
        writer.writerow(
            [
                _csv_safe(row["reference"]),
                row["created_at"],
                row["scheduled_date"] or "",
                row["completed_at"] or "",
                row["status"],
                _csv_safe(row["service"]),
                row["category_label"],
                _csv_safe(row["pickup_city"]),
                row["final_price"] or "",
                row["currency"],
                row["paid_total"],
                row["outstanding_total"],
                row["invoice_state"],
            ]
        )
    writer.writerow([])
    writer.writerow(
        [
            "Rows",
            row_count,
            "Note",
            (
                "This report excludes customer names, email addresses, phone "
                "numbers, and internal notes."
            ),
        ]
    )

    filename = (
        f"sam-services-group-executive-{period.start.isoformat()}-to-"
        f"{period.end.isoformat()}.csv"
    )
    response = HttpResponse(output.getvalue(), content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["X-Report-Row-Count"] = str(row_count)
    return response
