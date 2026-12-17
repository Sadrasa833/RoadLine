"""Database-driven executive metrics.

The dashboard is deliberately explicit about source fields.  Collected revenue
comes from paid invoices, while completed job value comes from the final price
recorded on completed service requests.  Quotes and estimates are never mixed
into collected revenue.
"""
from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.db.models import (
    Avg,
    Count,
    DecimalField,
    DurationField,
    ExpressionWrapper,
    F,
    Min,
    Q,
    Sum,
    Subquery,
    OuterRef,
)
from django.utils import timezone

from apps.customers.models import Customer
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle
from apps.requests.models import Invoice, Quote, RequestStatusHistory, ServiceRequest
from apps.requests.reference import mask_name
from apps.services.catalog import (
    ACTIVE_CATEGORY_KEYS,
    CATALOG_SLUG_SET,
    LEGACY_CATEGORY_KEY,
    SERVICE_CATEGORY_LABELS,
)
from apps.services.models import Service

from .periods import (
    DatePeriod,
    apply_invoice_filters,
    apply_request_filters,
    local_bounds,
    parse_period,
    resolve_filters,
)

CURRENCY = "CAD"
MONEY_FIELD = DecimalField(max_digits=12, decimal_places=2)
ACTIVE_JOB_STATUSES = [
    ServiceRequest.Status.CONFIRMED,
    ServiceRequest.Status.DRIVER_ASSIGNED,
    ServiceRequest.Status.EN_ROUTE,
    ServiceRequest.Status.IN_PROGRESS,
]
OPEN_PIPELINE_STATUSES = [
    ServiceRequest.Status.NEW,
    ServiceRequest.Status.PENDING_REVIEW,
    ServiceRequest.Status.QUOTED,
    ServiceRequest.Status.CONFIRMED,
    ServiceRequest.Status.DRIVER_ASSIGNED,
    ServiceRequest.Status.EN_ROUTE,
    ServiceRequest.Status.IN_PROGRESS,
]
STALE_HOURS = 24
STATUS_LABELS = dict(ServiceRequest.Status.choices)
VEHICLE_AVAILABILITY_LABELS = dict(Vehicle.Availability.choices)


def _decimal(value) -> Decimal:
    return value if isinstance(value, Decimal) else Decimal(str(value or 0))


def _money(value) -> str:
    return str(_decimal(value).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _rate(numerator, denominator) -> float | None:
    if not denominator:
        return None
    return round(float(numerator) / float(denominator) * 100, 1)


def _pct_change(current, previous) -> float | None:
    previous = _decimal(previous)
    if previous == 0:
        return None
    return round(float((_decimal(current) - previous) / previous * 100), 1)


def _duration_hours(value) -> float | None:
    if value is None:
        return None
    if hasattr(value, "total_seconds"):
        seconds = value.total_seconds()
    else:
        seconds = float(value)
    return round(seconds / 3600, 1)


def _money_metric(current, previous) -> dict:
    if current is None and previous is None:
        return {
            "current": None,
            "previous": None,
            "change": None,
            "change_pct": None,
        }
    current_value = _decimal(current) if current is not None else None
    previous_value = _decimal(previous) if previous is not None else None
    if current_value is None or previous_value is None:
        return {
            "current": _money(current_value) if current_value is not None else None,
            "previous": (
                _money(previous_value) if previous_value is not None else None
            ),
            "change": None,
            "change_pct": None,
        }
    return {
        "current": _money(current_value),
        "previous": _money(previous_value),
        "change": _money(current_value - previous_value),
        "change_pct": _pct_change(current_value, previous_value),
    }


def _number_metric(current, previous) -> dict:
    current = int(current or 0)
    previous = int(previous or 0)
    return {
        "current": current,
        "previous": previous,
        "change": current - previous,
        "change_pct": _pct_change(current, previous),
    }


def _rate_metric(current, previous) -> dict:
    current = current if current is not None else None
    previous = previous if previous is not None else None
    change = (
        round(current - previous, 1)
        if current is not None and previous is not None
        else None
    )
    return {
        "current": current,
        "previous": previous,
        "change_pp": change,
    }


def _duration_metric(current, previous) -> dict:
    change = (
        round(current - previous, 1)
        if current is not None and previous is not None
        else None
    )
    return {
        "current_hours": current,
        "previous_hours": previous,
        "change_hours": change,
        "change_pct": _pct_change(current, previous),
    }


def _avg_duration_hours(queryset, start_field: str, end_field: str) -> float | None:
    expression = ExpressionWrapper(
        F(end_field) - F(start_field),
        output_field=DurationField(),
    )
    value = queryset.aggregate(value=Avg(expression))["value"]
    return _duration_hours(value)


def _period_timestamp_range(period: DatePeriod, previous: bool = False):
    if previous:
        return local_bounds(period.previous_start, period.previous_end)
    return local_bounds(period.start, period.end)


def _filter_status_counts(queryset) -> dict:
    counts = {value: 0 for value in STATUS_LABELS}
    for row in queryset.values("status").annotate(total=Count("id")).order_by():
        counts[row["status"]] = row["total"]
    return counts


def _latest_quote_subquery(
    request_field: str, status: str, currency: str = CURRENCY
) -> Subquery:
    return Subquery(
        Quote.objects.filter(
            request=OuterRef(request_field),
            status=status,
            currency=currency,
        )
        .order_by("-version")
        .values("amount")[:1]
    )


def _invoice_totals(queryset) -> dict:
    values = queryset.aggregate(
        total=Sum("total"),
        count=Count("id"),
    )
    return {
        "total": _money(values["total"]),
        "count": int(values["count"] or 0),
    }


def _outstanding_as_of(period: DatePeriod, filters: dict, snapshot: date):
    queryset = apply_invoice_filters(
        Invoice.objects.filter(
            currency=CURRENCY,
            issued_on__isnull=False,
            issued_on__lte=snapshot,
        ),
        filters,
    ).exclude(
        status__in=[
            Invoice.Status.DRAFT,
            Invoice.Status.VOID,
        ]
    ).exclude(
        status=Invoice.Status.PAID,
        paid_on__isnull=True,
    )
    # PAID invoices with a paid date after the snapshot were still outstanding
    # at that historical point in time.
    queryset = queryset.filter(
        Q(paid_on__isnull=True) | Q(paid_on__gt=snapshot)
    )
    total = queryset.aggregate(total=Sum("total"), count=Count("id"))
    overdue = queryset.filter(due_on__isnull=False, due_on__lt=snapshot)
    overdue_total = overdue.aggregate(total=Sum("total"), count=Count("id"))
    return {
        "total": _money(total["total"]),
        "count": int(total["count"] or 0),
        "overdue_total": _money(overdue_total["total"]),
        "overdue_count": int(overdue_total["count"] or 0),
        "as_of": snapshot.isoformat(),
    }


def _invoice_aging(period: DatePeriod, filters: dict) -> list[dict]:
    end = period.end
    bucket_filters = [
        ("Not due / no due date", Q(due_on__isnull=True) | Q(due_on__gte=end)),
        (
            "1-30 days overdue",
            Q(due_on__lt=end, due_on__gte=end - timedelta(days=30)),
        ),
        (
            "31-60 days overdue",
            Q(
                due_on__lt=end - timedelta(days=30),
                due_on__gte=end - timedelta(days=60),
            ),
        ),
        (
            "61-90 days overdue",
            Q(
                due_on__lt=end - timedelta(days=60),
                due_on__gte=end - timedelta(days=90),
            ),
        ),
        (
            "Over 90 days overdue",
            Q(due_on__lt=end - timedelta(days=90)),
        ),
    ]
    queryset = apply_invoice_filters(
        Invoice.objects.filter(
            currency=CURRENCY,
            issued_on__isnull=False,
            issued_on__lte=end,
        ),
        filters,
    ).exclude(
        status__in=[
            Invoice.Status.DRAFT,
            Invoice.Status.VOID,
        ]
    ).exclude(
        status=Invoice.Status.PAID,
        paid_on__isnull=True,
    )
    queryset = queryset.filter(
        Q(paid_on__isnull=True) | Q(paid_on__gt=end)
    )
    aggregates = {}
    for key, (_, condition) in enumerate(bucket_filters):
        aggregates[f"count_{key}"] = Count("id", filter=condition)
        aggregates[f"total_{key}"] = Sum("total", filter=condition)
    summary = queryset.aggregate(**aggregates)
    return [
        {
            "label": label,
            "count": int(summary[f"count_{key}"] or 0),
            "total": _money(summary[f"total_{key}"]),
            "key": key,
        }
        for key, (label, _) in enumerate(bucket_filters)
    ]


def _trend(paid_queryset, period: DatePeriod) -> dict:
    rows = list(
        paid_queryset.values("paid_on")
        .annotate(revenue=Sum("total"), invoices=Count("id"))
        .order_by("paid_on")
    )
    values = {
        row["paid_on"]: {
            "revenue": _decimal(row["revenue"]),
            "invoices": int(row["invoices"] or 0),
        }
        for row in rows
    }
    total_days = (period.end - period.start).days + 1
    points = []

    if total_days <= 31:
        granularity = "day"
        cursor = period.start
        while cursor <= period.end:
            key = cursor
            label = f"{cursor:%b} {cursor.day}"
            bucket = values.get(key, {"revenue": Decimal("0.00"), "invoices": 0})
            points.append(
                {
                    "date": key.isoformat(),
                    "label": label,
                    "revenue": _money(bucket["revenue"]),
                    "invoices": bucket["invoices"],
                }
            )
            cursor += timedelta(days=1)
    elif total_days <= 120:
        granularity = "week"
        first = period.start - timedelta(days=period.start.weekday())
        last = period.end
        cursor = first
        while cursor <= last:
            week_end = cursor + timedelta(days=6)
            bucket = {"revenue": Decimal("0.00"), "invoices": 0}
            for paid_on, row in values.items():
                if cursor <= paid_on <= week_end:
                    bucket["revenue"] += row["revenue"]
                    bucket["invoices"] += row["invoices"]
            points.append(
                {
                    "date": cursor.isoformat(),
                    "label": f"Week of {cursor:%b} {cursor.day}",
                    "revenue": _money(bucket["revenue"]),
                    "invoices": bucket["invoices"],
                }
            )
            cursor += timedelta(days=7)
    else:
        granularity = "month"
        cursor = period.start.replace(day=1)
        last_month = period.end.replace(day=1)
        while cursor <= last_month:
            if cursor.month == 12:
                next_month = cursor.replace(year=cursor.year + 1, month=1)
            else:
                next_month = cursor.replace(month=cursor.month + 1)
            bucket = {"revenue": Decimal("0.00"), "invoices": 0}
            for paid_on, row in values.items():
                if cursor <= paid_on < next_month:
                    bucket["revenue"] += row["revenue"]
                    bucket["invoices"] += row["invoices"]
            points.append(
                {
                    "date": cursor.isoformat(),
                    "label": f"{cursor:%b} %Y",
                    "revenue": _money(bucket["revenue"]),
                    "invoices": bucket["invoices"],
                }
            )
            cursor = next_month

    return {"granularity": granularity, "points": points}


def _at_risk_item(request_obj, reason: str) -> dict:
    return {
        "id": str(request_obj.id),
        "reference": request_obj.reference,
        "status": request_obj.status,
        "status_label": status_label(request_obj.status),
        "service": request_obj.service.title,
        "pickup_city": request_obj.pickup_city,
        "scheduled_date": (
            request_obj.scheduled_date.isoformat()
            if request_obj.scheduled_date
            else None
        ),
        "created_at": request_obj.created_at.isoformat(),
        "reason": reason,
    }


def status_label(value: str) -> str:
    return STATUS_LABELS.get(value, value.replace("_", " ").title())


def _build_options(filters: dict) -> dict:
    services = list(
        Service.objects.filter(
            is_active=True,
            is_legacy=False,
            slug__in=CATALOG_SLUG_SET,
        )
        .order_by("sort_order", "title")
        .values("slug", "title", "category")
    )
    for service in services:
        service["category_label"] = SERVICE_CATEGORY_LABELS.get(
            service["category"], service["category"]
        )
    cities = list(
        ServiceRequest.objects.exclude(pickup_city="")
        .values("pickup_city")
        .annotate(total=Count("id"))
        .order_by("-total", "pickup_city")[:50]
    )
    return {
        "selected": {"service": filters.get("service"), "city": filters.get("city")},
        "services": services,
        "cities": [row["pickup_city"] for row in cities],
    }


def build_dashboard(params) -> dict:
    period = parse_period(params)
    filters = resolve_filters(params)
    current_start, current_end = _period_timestamp_range(period)
    previous_start, previous_end = _period_timestamp_range(period, previous=True)
    today = timezone.localdate()
    now = timezone.now()

    requests_base = apply_request_filters(ServiceRequest.objects.all(), filters)
    current_requests = requests_base.filter(
        created_at__gte=current_start,
        created_at__lt=current_end,
    )
    previous_requests = requests_base.filter(
        created_at__gte=previous_start,
        created_at__lt=previous_end,
    )
    current_status_counts = _filter_status_counts(current_requests)
    previous_status_counts = _filter_status_counts(previous_requests)
    pipeline_counts = _filter_status_counts(requests_base)

    current_completed = requests_base.filter(
        completed_at__gte=current_start,
        completed_at__lt=current_end,
    )
    previous_completed = requests_base.filter(
        completed_at__gte=previous_start,
        completed_at__lt=previous_end,
    )
    paid_current = apply_invoice_filters(
        Invoice.objects.filter(
            status=Invoice.Status.PAID,
            currency=CURRENCY,
            paid_on__gte=period.start,
            paid_on__lte=period.end,
        ),
        filters,
    )
    paid_previous = apply_invoice_filters(
        Invoice.objects.filter(
            status=Invoice.Status.PAID,
            currency=CURRENCY,
            paid_on__gte=period.previous_start,
            paid_on__lte=period.previous_end,
        ),
        filters,
    )
    paid_current_totals = _invoice_totals(paid_current)
    paid_previous_totals = _invoice_totals(paid_previous)

    completed_current_values = current_completed.filter(
        currency=CURRENCY,
        final_price__isnull=False,
    ).aggregate(
        value=Sum("final_price"),
        priced=Count("id"),
    )
    completed_previous_values = previous_completed.filter(
        currency=CURRENCY,
        final_price__isnull=False,
    ).aggregate(
        value=Sum("final_price"),
        priced=Count("id"),
    )
    completed_current_value = _decimal(completed_current_values["value"])
    completed_previous_value = _decimal(completed_previous_values["value"])
    completed_current_count = current_completed.count()
    completed_previous_count = previous_completed.count()
    completed_with_price = int(completed_current_values["priced"] or 0)
    completed_missing_price = current_completed.filter(
        Q(final_price__isnull=True) | ~Q(currency=CURRENCY)
    ).count()

    current_average_value = (
        completed_current_value / completed_with_price
        if completed_with_price
        else None
    )
    previous_average_value = (
        completed_previous_value / int(completed_previous_values["priced"] or 0)
        if completed_previous_values["priced"]
        else None
    )
    current_aov = (
        _decimal(paid_current_totals["total"]) / paid_current_totals["count"]
        if paid_current_totals["count"]
        else None
    )
    previous_aov = (
        _decimal(paid_previous_totals["total"]) / paid_previous_totals["count"]
        if paid_previous_totals["count"]
        else None
    )

    accepted_current = current_requests.filter(currency=CURRENCY).annotate(
        quote_amount=_latest_quote_subquery("pk", Quote.Status.ACCEPTED)
    )
    open_requests = requests_base.exclude(
        status__in=[ServiceRequest.Status.COMPLETED, ServiceRequest.Status.CANCELLED]
    ).filter(currency=CURRENCY)
    open_requests = open_requests.annotate(
        quote_amount=_latest_quote_subquery("pk", Quote.Status.SENT)
    )
    accepted_quote_value = _decimal(
        accepted_current.aggregate(value=Sum("quote_amount"))["value"]
    )
    open_quote_value = _decimal(
        open_requests.aggregate(value=Sum("quote_amount"))["value"]
    )
    estimated_pipeline_value = _decimal(
        open_requests.aggregate(value=Sum("estimated_price"))["value"]
    )

    outstanding_current = _outstanding_as_of(period, filters, period.end)
    outstanding_previous = _outstanding_as_of(
        period, filters, period.previous_end
    )

    issued_in_period = apply_invoice_filters(
        Invoice.objects.filter(
            currency=CURRENCY,
            issued_on__gte=period.start,
            issued_on__lte=period.end,
        ),
        filters,
    )
    invoice_status = {
        status: {"count": 0, "total": "0.00"}
        for status in (
            Invoice.Status.DRAFT,
            Invoice.Status.ISSUED,
            Invoice.Status.PAID,
            Invoice.Status.VOID,
        )
    }
    for row in issued_in_period.values("status").annotate(
        total=Sum("total"), count=Count("id")
    ).order_by():
        invoice_status[row["status"]] = {
            "count": int(row["count"] or 0),
            "total": _money(row["total"]),
        }

    revenue_by_service = []
    category_totals = {}
    for row in (
        paid_current.values(
            "request__service__title",
            "request__service__category",
            "request__service__is_legacy",
        )
        .annotate(revenue=Sum("total"), invoices=Count("id"))
        .order_by("-revenue")
    ):
        raw_category = row["request__service__category"]
        is_legacy = bool(row["request__service__is_legacy"]) or (
            raw_category not in ACTIVE_CATEGORY_KEYS
        )
        category_key = LEGACY_CATEGORY_KEY if is_legacy else raw_category
        revenue_by_service.append(
            {
                "service": row["request__service__title"],
                "category": category_key,
                "category_label": SERVICE_CATEGORY_LABELS.get(
                    category_key, LEGACY_CATEGORY_KEY
                ),
                "is_legacy": is_legacy,
                "revenue": _money(row["revenue"]),
                "share": _rate(row["revenue"], paid_current_totals["total"]),
                "invoices": int(row["invoices"] or 0),
            }
        )
        bucket = category_totals.setdefault(
            category_key,
            {
                "category": category_key,
                "category_label": SERVICE_CATEGORY_LABELS.get(
                    category_key, LEGACY_CATEGORY_KEY
                ),
                "is_legacy": is_legacy,
                "revenue": Decimal("0.00"),
                "invoices": 0,
            },
        )
        bucket["revenue"] += _decimal(row["revenue"])
        bucket["invoices"] += int(row["invoices"] or 0)
    revenue_by_category = [
        {
            **row,
            "revenue": _money(row["revenue"]),
            "share": _rate(row["revenue"], paid_current_totals["total"]),
        }
        for row in sorted(
            category_totals.values(),
            key=lambda item: (-item["revenue"], item["category"]),
        )
    ]
    revenue_by_city = [
        {
            "city": row["request__pickup_city"] or "Unknown",
            "revenue": _money(row["revenue"]),
            "share": _rate(row["revenue"], paid_current_totals["total"]),
            "invoices": int(row["invoices"] or 0),
        }
        for row in paid_current.values("request__pickup_city")
        .annotate(revenue=Sum("total"), invoices=Count("id"))
        .order_by("-revenue")
    ]

    confirmed_current_count = (
        apply_request_filters(
            RequestStatusHistory.objects.filter(
                to_status=ServiceRequest.Status.CONFIRMED,
                created_at__gte=current_start,
                created_at__lt=current_end,
                request__created_at__gte=current_start,
                request__created_at__lt=current_end,
            ),
            filters,
            prefix="request__",
        )
        .values("request_id")
        .distinct()
        .count()
    )
    confirmed_previous_count = (
        apply_request_filters(
            RequestStatusHistory.objects.filter(
                to_status=ServiceRequest.Status.CONFIRMED,
                created_at__gte=previous_start,
                created_at__lt=previous_end,
                request__created_at__gte=previous_start,
                request__created_at__lt=previous_end,
            ),
            filters,
            prefix="request__",
        )
        .values("request_id")
        .distinct()
        .count()
    )
    current_conversion = _rate(
        confirmed_current_count, current_requests.count()
    )
    previous_conversion = _rate(
        confirmed_previous_count, previous_requests.count()
    )

    current_cohort = current_requests.annotate(
        confirmed_at=Min(
            "status_history__created_at",
            filter=Q(
                status_history__to_status=ServiceRequest.Status.CONFIRMED
            ),
        ),
        assigned_at=Min(
            "status_history__created_at",
            filter=Q(
                status_history__to_status=ServiceRequest.Status.DRIVER_ASSIGNED
            ),
        ),
    )
    previous_cohort = previous_requests.annotate(
        confirmed_at=Min(
            "status_history__created_at",
            filter=Q(
                status_history__to_status=ServiceRequest.Status.CONFIRMED
            ),
        ),
        assigned_at=Min(
            "status_history__created_at",
            filter=Q(
                status_history__to_status=ServiceRequest.Status.DRIVER_ASSIGNED
            ),
        ),
    )
    average_request_to_confirmation = _avg_duration_hours(
        current_cohort.filter(
            confirmed_at__isnull=False,
            confirmed_at__lt=current_end,
        ),
        "created_at",
        "confirmed_at",
    )
    previous_request_to_confirmation = _avg_duration_hours(
        previous_cohort.filter(
            confirmed_at__isnull=False,
            confirmed_at__lt=previous_end,
        ),
        "created_at",
        "confirmed_at",
    )
    average_confirmation_to_assignment = _avg_duration_hours(
        current_cohort.filter(
            confirmed_at__isnull=False,
            assigned_at__isnull=False,
            assigned_at__gte=F("confirmed_at"),
            assigned_at__lt=current_end,
        ),
        "confirmed_at",
        "assigned_at",
    )
    previous_confirmation_to_assignment = _avg_duration_hours(
        previous_cohort.filter(
            confirmed_at__isnull=False,
            assigned_at__isnull=False,
            assigned_at__gte=F("confirmed_at"),
            assigned_at__lt=previous_end,
        ),
        "confirmed_at",
        "assigned_at",
    )
    average_completion_time = _avg_duration_hours(
        current_completed, "created_at", "completed_at"
    )
    previous_completion_time = _avg_duration_hours(
        previous_completed, "created_at", "completed_at"
    )

    cancelled_current_count = current_requests.filter(
        cancelled_at__isnull=False,
        cancelled_at__lt=current_end,
    ).count()
    cancelled_previous_count = previous_requests.filter(
        cancelled_at__isnull=False,
        cancelled_at__lt=previous_end,
    ).count()
    current_cancellation_rate = _rate(
        cancelled_current_count, current_requests.count()
    )
    previous_cancellation_rate = _rate(
        cancelled_previous_count, previous_requests.count()
    )

    active_jobs = sum(
        pipeline_counts[status] for status in ACTIVE_JOB_STATUSES
    )
    awaiting_review = (
        pipeline_counts[ServiceRequest.Status.NEW]
        + pipeline_counts[ServiceRequest.Status.PENDING_REVIEW]
    )
    awaiting_confirmation = pipeline_counts[ServiceRequest.Status.QUOTED]
    awaiting_driver = requests_base.filter(
        status=ServiceRequest.Status.CONFIRMED,
        assigned_driver__isnull=True,
    ).count()

    overdue_scheduled = (
        requests_base.filter(
            scheduled_date__lt=today,
            status__in=OPEN_PIPELINE_STATUSES,
        )
        .select_related("service")
        .order_by("scheduled_date", "created_at")
    )
    unassigned_confirmed = (
        requests_base.filter(
            status=ServiceRequest.Status.CONFIRMED,
            assigned_driver__isnull=True,
        )
        .annotate(
            confirmed_at=Min(
                "status_history__created_at",
                filter=Q(
                    status_history__to_status=ServiceRequest.Status.CONFIRMED
                ),
            )
        )
        .filter(confirmed_at__lt=now - timedelta(hours=STALE_HOURS))
        .select_related("service")
        .order_by("confirmed_at")
    )
    stale_review = requests_base.filter(
        status__in=[
            ServiceRequest.Status.NEW,
            ServiceRequest.Status.PENDING_REVIEW,
        ],
        created_at__lt=now - timedelta(hours=STALE_HOURS),
    ).select_related("service")
    at_risk = {
        "overdue_scheduled": {
            "count": overdue_scheduled.count(),
            "items": [
                _at_risk_item(
                    item, "Scheduled service date has passed without completion."
                )
                for item in overdue_scheduled[:5]
            ],
        },
        "unassigned_over_24h": {
            "count": unassigned_confirmed.count(),
            "items": [
                _at_risk_item(
                    item, "Confirmed for more than 24 hours without a driver."
                )
                for item in unassigned_confirmed[:5]
            ],
        },
        "review_over_24h": {
            "count": stale_review.count(),
            "items": [
                _at_risk_item(
                    item, "Waiting for review for more than 24 hours."
                )
                for item in stale_review[:5]
            ],
        },
    }
    at_risk["total"] = sum(
        at_risk[key]["count"]
        for key in ("overdue_scheduled", "unassigned_over_24h", "review_over_24h")
    )

    bottlenecks = []
    for key, label, count in (
        (
            "review",
            "Requests awaiting review",
            awaiting_review,
        ),
        (
            "confirmation",
            "Quotes awaiting customer confirmation",
            awaiting_confirmation,
        ),
        (
            "driver",
            "Confirmed requests awaiting a driver",
            awaiting_driver,
        ),
        (
            "overdue_scheduled",
            "Scheduled services past their date",
            at_risk["overdue_scheduled"]["count"],
        ),
    ):
        if count:
            bottlenecks.append(
                {
                    "key": key,
                    "label": label,
                    "count": count,
                }
            )

    vehicles = Vehicle.objects.filter(is_active=True)
    vehicle_availability = {
        key: 0 for key in VEHICLE_AVAILABILITY_LABELS
    }
    for row in vehicles.values("availability").annotate(
        total=Count("id")
    ).order_by():
        vehicle_availability[row["availability"]] = row["total"]
    total_vehicles = vehicles.count()
    on_job_vehicles = vehicle_availability[Vehicle.Availability.ON_JOB]
    active_requests_by_vehicle = {
        row["assigned_vehicle_id"]: row["total"]
        for row in requests_base.filter(
            status__in=ACTIVE_JOB_STATUSES,
            assigned_vehicle__isnull=False,
        )
        .values("assigned_vehicle_id")
        .annotate(total=Count("id"))
    }
    completed_by_vehicle = {
        row["assigned_vehicle_id"]: row["total"]
        for row in current_completed.filter(
            assigned_vehicle__isnull=False
        )
        .values("assigned_vehicle_id")
        .annotate(total=Count("id"))
    }
    fleet_rows = [
        {
            "id": str(vehicle.id),
            "name": vehicle.name,
            "unit_number": vehicle.unit_number or "",
            "category": vehicle.category.name,
            "availability": vehicle.availability,
            "availability_label": VEHICLE_AVAILABILITY_LABELS.get(
                vehicle.availability, vehicle.availability
            ),
            "active_jobs": active_requests_by_vehicle.get(vehicle.id, 0),
            "completed_jobs": completed_by_vehicle.get(vehicle.id, 0),
        }
        for vehicle in vehicles.select_related("category").order_by("name")
    ]
    fleet_categories = [
        {
            "name": row["category__name"],
            "total": row["total"],
            "available": row["available"],
            "on_job": row["on_job"],
        }
        for row in vehicles.values("category__name").annotate(
            total=Count("id"),
            available=Count(
                "id", filter=Q(availability=Vehicle.Availability.AVAILABLE)
            ),
            on_job=Count(
                "id", filter=Q(availability=Vehicle.Availability.ON_JOB)
            ),
        ).order_by("category__name")
    ]

    active_drivers = Driver.objects.filter(
        employment_status=Driver.EmploymentStatus.ACTIVE
    )
    driver_availability = {
        key: 0 for key in dict(Driver.Availability.choices)
    }
    for row in active_drivers.values("availability").annotate(
        total=Count("id")
    ).order_by():
        driver_availability[row["availability"]] = row["total"]
    active_by_driver = {
        row["assigned_driver_id"]: row["total"]
        for row in requests_base.filter(
            status__in=ACTIVE_JOB_STATUSES,
            assigned_driver__isnull=False,
        )
        .values("assigned_driver_id")
        .annotate(total=Count("id"))
    }
    completed_by_driver = {
        row["assigned_driver_id"]: row["total"]
        for row in current_completed.filter(assigned_driver__isnull=False)
        .values("assigned_driver_id")
        .annotate(total=Count("id"))
    }
    total_active_drivers = active_drivers.count()
    on_job_drivers = driver_availability[Driver.Availability.ON_JOB]
    driver_rows = [
        {
            "id": str(driver.id),
            "name": driver.full_name,
            "availability": driver.availability,
            "availability_label": Driver.Availability(driver.availability).label,
            "active_jobs": active_by_driver.get(driver.id, 0),
            "completed_jobs": completed_by_driver.get(driver.id, 0),
        }
        for driver in active_drivers.order_by("full_name")
    ]

    active_customer_ids = set(
        current_requests.exclude(customer__isnull=True)
        .values_list("customer_id", flat=True)
        .distinct()
    )
    previous_customer_ids = set(
        previous_requests.exclude(customer__isnull=True)
        .values_list("customer_id", flat=True)
        .distinct()
    )
    prior_customer_ids = set(
        requests_base.filter(
            created_at__lt=current_start,
            customer__isnull=False,
        )
        .values_list("customer_id", flat=True)
        .distinct()
    )
    new_customer_ids = active_customer_ids - prior_customer_ids
    returning_customer_ids = active_customer_ids & prior_customer_ids
    repeat_customer_ids = set(
        current_requests.exclude(customer__isnull=True)
        .values("customer_id")
        .annotate(total=Count("id"))
        .filter(total__gte=2)
        .values_list("customer_id", flat=True)
    )
    top_customers = []
    for row in (
        paid_current.exclude(request__customer__isnull=True)
        .values(
            "request__customer_id",
            "request__customer__name",
            "request__customer__company",
        )
        .annotate(
            revenue=Sum("total"),
            jobs=Count("request_id", distinct=True),
        )
        .order_by("-revenue")[:5]
    ):
        company = (row["request__customer__company"] or "").strip()
        top_customers.append(
            {
                "label": company or mask_name(row["request__customer__name"]),
                "revenue": _money(row["revenue"]),
                "completed_jobs": int(row["jobs"] or 0),
            }
        )
    demand_by_city = [
        {
            "city": row["pickup_city"] or "Unknown",
            "requests": row["total"],
        }
        for row in current_requests.values("pickup_city")
        .annotate(total=Count("id"))
        .order_by("-total", "pickup_city")[:8]
    ]
    requests_without_customer = current_requests.filter(
        customer__isnull=True
    ).count()

    completed_with_invoice = current_completed.filter(
        invoices__status__in=[Invoice.Status.ISSUED, Invoice.Status.PAID]
    ).distinct().count()
    invoice_coverage = _rate(completed_with_invoice, completed_current_count)
    customer_coverage = _rate(
        current_requests.count() - requests_without_customer,
        current_requests.count(),
    )

    paid_missing_date = apply_invoice_filters(
        Invoice.objects.filter(
            status=Invoice.Status.PAID,
            currency=CURRENCY,
            paid_on__isnull=True,
        ),
        filters,
    ).aggregate(total=Sum("total"), count=Count("id"))
    mixed_currency_invoices = apply_invoice_filters(
        Invoice.objects.filter(
            paid_on__gte=period.start,
            paid_on__lte=period.end,
        ).exclude(currency=CURRENCY),
        filters,
    ).count()

    warnings = []
    if completed_current_count and invoice_coverage is not None and invoice_coverage < 80:
        warnings.append(
            {
                "code": "invoice_coverage",
                "message": (
                    f"Only {invoice_coverage:.1f}% of completed jobs in this "
                    "period have an issued or paid invoice."
                ),
            }
        )
    if completed_missing_price:
        warnings.append(
            {
                "code": "missing_final_price",
                "message": (
                    f"{completed_missing_price} completed job(s) have no CAD "
                    "final price and are excluded from completed job value."
                ),
            }
        )
    if paid_missing_date["count"]:
        warnings.append(
            {
                "code": "missing_paid_on",
                "message": (
                    f"{paid_missing_date['count']} paid invoice(s) worth "
                    f"{_money(paid_missing_date['total'])} are missing a paid date; "
                    "they are excluded from receivables and period revenue."
                ),
            }
        )
    if requests_without_customer:
        warnings.append(
            {
                "code": "missing_customer_link",
                "message": (
                    f"{requests_without_customer} request(s) in this period are "
                    "not linked to a customer profile; retention metrics exclude them."
                ),
            }
        )
    if mixed_currency_invoices:
        warnings.append(
            {
                "code": "mixed_currency",
                "message": (
                    f"{mixed_currency_invoices} invoice(s) use a non-CAD currency. "
                    "Financial totals are limited to CAD."
                ),
            }
        )
    if completed_current_count and paid_current_totals["count"] == 0:
        warnings.append(
            {
                "code": "no_paid_invoices",
                "message": (
                    "Completed jobs exist, but no paid CAD invoices fall in this "
                    "period. Collected revenue is shown as zero rather than using "
                    "quotes or outstanding amounts."
                ),
            }
        )

    unavailable = [
        {
            "metric": "Customer satisfaction",
            "reason": (
                "No feedback, survey, or rating model exists. Satisfaction must "
                "not be inferred from request outcomes."
            ),
        },
        {
            "metric": "True on-time performance",
            "reason": (
                "The schema stores a scheduled date and time window but no actual "
                "arrival, start, or finish timestamps against that window."
            ),
        },
        {
            "metric": "Refunds and credit notes",
            "reason": "Invoices have no refund, credit-note, or adjustment model.",
        },
        {
            "metric": "Driver efficiency and hours",
            "reason": (
                "There are no shift, hours-worked, distance, or telematics records. "
                "Driver workload is assignment-based only."
            ),
        },
        {
            "metric": "Historical vehicle utilization",
            "reason": (
                "Vehicle availability is a current snapshot; there is no time-in-use "
                "log for true historical utilization."
            ),
        },
        {
            "metric": "Profit, COGS, and taxes",
            "reason": (
                "The schema does not record job costs, payroll, or tax liabilities, "
                "so margin and profit cannot be calculated."
            ),
        },
    ]

    revenue_metric = _money_metric(
        paid_current_totals["total"], paid_previous_totals["total"]
    )
    completed_jobs_metric = _number_metric(
        completed_current_count, completed_previous_count
    )
    requests_metric = _number_metric(
        current_requests.count(), previous_requests.count()
    )
    average_order_metric = _money_metric(current_aov, previous_aov)
    average_job_value_metric = _money_metric(
        current_average_value, previous_average_value
    )
    outstanding_metric = _money_metric(
        outstanding_current["total"], outstanding_previous["total"]
    )
    conversion_metric = _rate_metric(current_conversion, previous_conversion)
    cancellation_metric = _rate_metric(
        current_cancellation_rate, previous_cancellation_rate
    )

    insights = []
    if revenue_metric["change_pct"] is not None:
        if abs(revenue_metric["change_pct"]) >= 10:
            positive = revenue_metric["change_pct"] > 0
            insights.append(
                {
                    "id": "revenue-change",
                    "severity": "positive" if positive else "warning",
                    "title": (
                        "Collected revenue increased"
                        if positive
                        else "Collected revenue decreased"
                    ),
                    "detail": (
                        f"Collected revenue was {revenue_metric['current']} in "
                        f"the selected period versus {revenue_metric['previous']} "
                        f"in the comparison period "
                        f"({revenue_metric['change_pct']:+.1f}%)."
                    ),
                    "rule": (
                        "Flagged when paid-invoice revenue changes by at least "
                        "10% versus the comparison period."
                    ),
                    "metric": "collected_revenue",
                }
            )
    elif paid_current_totals["count"] and not paid_previous_totals["count"]:
        insights.append(
            {
                "id": "revenue-baseline",
                "severity": "neutral",
                "title": "Collected revenue has no prior baseline",
                "detail": (
                    f"{revenue_metric['current']} was collected in the selected "
                    "period, while the comparison period had no paid invoices."
                ),
                "rule": "Reported when the comparison period has no paid revenue.",
                "metric": "collected_revenue",
            }
        )

    if completed_jobs_metric["change_pct"] is not None:
        if abs(completed_jobs_metric["change_pct"]) >= 10:
            positive = completed_jobs_metric["change_pct"] > 0
            insights.append(
                {
                    "id": "completed-jobs-change",
                    "severity": "positive" if positive else "warning",
                    "title": (
                        "Completed job volume increased"
                        if positive
                        else "Completed job volume decreased"
                    ),
                    "detail": (
                        f"{completed_jobs_metric['current']} jobs were completed "
                        f"versus {completed_jobs_metric['previous']} in the "
                        f"comparison period "
                        f"({completed_jobs_metric['change_pct']:+.1f}%)."
                    ),
                    "rule": (
                        "Flagged when completed jobs change by at least 10% "
                        "versus the comparison period."
                    ),
                    "metric": "completed_jobs",
                }
            )

    if conversion_metric["change_pp"] is not None:
        if abs(conversion_metric["change_pp"]) >= 5:
            positive = conversion_metric["change_pp"] > 0
            insights.append(
                {
                    "id": "conversion-change",
                    "severity": "positive" if positive else "warning",
                    "title": (
                        "Request conversion improved"
                        if positive
                        else "Request conversion declined"
                    ),
                    "detail": (
                        f"Requests reaching confirmed status changed from "
                        f"{conversion_metric['previous']}% to "
                        f"{conversion_metric['current']}% "
                        f"({conversion_metric['change_pp']:+.1f} percentage points)."
                    ),
                    "rule": (
                        "Flagged when the share of period requests reaching "
                        "confirmed changes by at least 5 percentage points."
                    ),
                    "metric": "conversion_rate",
                }
            )

    if current_cancellation_rate is not None and current_cancellation_rate >= 20:
        insights.append(
            {
                "id": "cancellation-rate",
                "severity": "warning",
                "title": "Cancellation rate needs review",
                "detail": (
                    f"{current_cancellation_rate}% of requests created in this "
                    f"period were cancelled by the period end "
                    f"({cancelled_current_count} requests)."
                ),
                "rule": "Flagged when cohort cancellations reach 20% or more.",
                "metric": "cancellation_rate",
            }
        )

    alerts = []
    if outstanding_current["overdue_count"]:
        alerts.append(
            {
                "id": "overdue-invoices",
                "severity": "critical",
                "title": "Overdue invoices are outstanding",
                "detail": (
                    f"{outstanding_current['overdue_count']} invoice(s) worth "
                    f"{outstanding_current['overdue_total']} are past due as of "
                    f"{outstanding_current['as_of']}."
                ),
                "rule": "Invoices with a due date before the period end and no payment by that date.",
                "metric": "overdue_receivables",
            }
        )
    if at_risk["unassigned_over_24h"]["count"]:
        alerts.append(
            {
                "id": "unassigned-jobs",
                "severity": "warning",
                "title": "Confirmed jobs are waiting for a driver",
                "detail": (
                    f"{at_risk['unassigned_over_24h']['count']} confirmed job(s) "
                    "have waited more than 24 hours without a driver assignment."
                ),
                "rule": "Current confirmed requests with a confirmation timestamp older than 24 hours.",
                "metric": "unassigned_jobs",
            }
        )
    if at_risk["overdue_scheduled"]["count"]:
        alerts.append(
            {
                "id": "overdue-scheduled",
                "severity": "warning",
                "title": "Scheduled service dates have passed",
                "detail": (
                    f"{at_risk['overdue_scheduled']['count']} open request(s) have "
                    "a scheduled date before today."
                ),
                "rule": "Open requests whose scheduled_date is before the local current date.",
                "metric": "overdue_scheduled_jobs",
            }
        )
    if completed_current_count and invoice_coverage is not None and invoice_coverage < 80:
        alerts.append(
            {
                "id": "invoice-coverage",
                "severity": "warning",
                "title": "Invoice coverage is incomplete",
                "detail": (
                    f"{completed_with_invoice} of {completed_current_count} "
                    f"completed jobs ({invoice_coverage:.1f}%) have an issued or "
                    "paid invoice."
                ),
                "rule": "Flagged when fewer than 80% of completed jobs have an invoice.",
                "metric": "invoice_coverage",
            }
        )
    if not current_requests.exists() and not paid_current_totals["count"]:
        insights.append(
            {
                "id": "no-activity",
                "severity": "neutral",
                "title": "No activity in this period",
                "detail": (
                    "No service requests were created and no CAD invoices were "
                    "paid in the selected period."
                ),
                "rule": "Reported when both request intake and collected revenue are zero.",
                "metric": "activity",
            }
        )

    return {
        "generated_at": timezone.now(),
        "currency": CURRENCY,
        "period": period.as_dict(),
        "filters": _build_options(filters),
        "overview": {
            "collected_revenue": revenue_metric,
            "completed_job_value": _money_metric(
                completed_current_value, completed_previous_value
            ),
            "completed_jobs": completed_jobs_metric,
            "requests": requests_metric,
            "average_order_value": average_order_metric,
            "average_completed_job_value": average_job_value_metric,
            "conversion_rate": conversion_metric,
            "cancellation_rate": cancellation_metric,
            "outstanding_receivables": outstanding_metric,
            "active_jobs": active_jobs,
        },
        "financial": {
            "collected_revenue": revenue_metric,
            "paid_invoice_count": paid_current_totals["count"],
            "completed_job_value": _money_metric(
                completed_current_value, completed_previous_value
            ),
            "completed_jobs_with_final_price": completed_with_price,
            "average_order_value": average_order_metric,
            "average_completed_job_value": average_job_value_metric,
            "accepted_quote_value": _money(accepted_quote_value),
            "open_quote_value": _money(open_quote_value),
            "estimated_open_pipeline_value": _money(estimated_pipeline_value),
            "outstanding_receivables": outstanding_metric,
            "outstanding": outstanding_current,
            "previous_outstanding": outstanding_previous,
            "invoice_aging": _invoice_aging(period, filters),
            "invoice_status": invoice_status,
            "revenue_by_category": revenue_by_category,
            "revenue_by_service": revenue_by_service,
            "revenue_by_city": revenue_by_city,
            "trend": _trend(paid_current, period),
        },
        "operations": {
            "requests_created": requests_metric,
            "completed_jobs": completed_jobs_metric,
            "cancelled_jobs": _number_metric(
                cancelled_current_count, cancelled_previous_count
            ),
            "status_counts_period": current_status_counts,
            "status_counts_previous_period": previous_status_counts,
            "status_pipeline": pipeline_counts,
            "active_jobs": active_jobs,
            "awaiting_review": awaiting_review,
            "awaiting_confirmation": awaiting_confirmation,
            "awaiting_driver_assignment": awaiting_driver,
            "conversion_rate": conversion_metric,
            "cancellation_rate": cancellation_metric,
            "cycle_times": {
                "request_to_confirmation": _duration_metric(
                    average_request_to_confirmation,
                    previous_request_to_confirmation,
                ),
                "confirmation_to_assignment": _duration_metric(
                    average_confirmation_to_assignment,
                    previous_confirmation_to_assignment,
                ),
                "request_to_completion": _duration_metric(
                    average_completion_time,
                    previous_completion_time,
                ),
            },
            "bottlenecks": bottlenecks,
            "at_risk": at_risk,
        },
        "fleet": {
            "total_active": total_vehicles,
            "availability": vehicle_availability,
            "availability_scope": "company_wide",
            "availability_note": (
                "Availability and category totals cover all active vehicles. "
                "Date, service, and vehicle filters apply only to job counts."
            ),
            "utilization_rate": _rate(on_job_vehicles, total_vehicles),
            "jobs_completed_in_period": completed_current_count,
            "completed_jobs_with_vehicle": current_completed.filter(
                assigned_vehicle__isnull=False
            ).count(),
            "categories": fleet_categories,
            "vehicles": fleet_rows,
        },
        "drivers": {
            "active_drivers": total_active_drivers,
            "availability": driver_availability,
            "availability_scope": "company_wide",
            "availability_note": (
                "Availability covers all active drivers. Date, service, and "
                "driver filters apply only to job counts."
            ),
            "utilization_rate": _rate(on_job_drivers, total_active_drivers),
            "jobs_completed_in_period": completed_current_count,
            "completed_jobs_with_driver": current_completed.filter(
                assigned_driver__isnull=False
            ).count(),
            "workload": driver_rows,
        },
        "customers": {
            "total_profiles": Customer.objects.count(),
            "active_in_period": len(active_customer_ids),
            "new_in_period": len(new_customer_ids),
            "returning_in_period": len(returning_customer_ids),
            "returning_rate": _rate(
                len(returning_customer_ids), len(active_customer_ids)
            ),
            "retention_rate": (
                _rate(
                    len(active_customer_ids & previous_customer_ids),
                    len(previous_customer_ids),
                )
                if previous_customer_ids
                else None
            ),
            "repeat_booking_rate": _rate(
                len(repeat_customer_ids), len(active_customer_ids)
            ),
            "top_customers": top_customers,
            "demand_by_city": demand_by_city,
            "requests_without_customer": requests_without_customer,
        },
        "insights": insights,
        "alerts": alerts,
        "data_quality": {
            "revenue_source": (
                "Collected revenue uses PAID invoices assigned to paid_on dates. "
                "Only CAD invoices are included."
            ),
            "completed_job_value_source": (
                "Completed job value uses final_price on requests completed in "
                "the selected period. It is recorded job value, not necessarily "
                "collected cash."
            ),
            "receivables_source": (
                "Outstanding receivables include issued CAD invoices that are "
                "open at period end. PAID invoices are excluded even when "
                "paid_on is missing; those appear in coverage and warnings."
            ),
            "invoice_aging_basis": (
                "Aging is measured at period end. Not due means no due date or "
                "a due date on/after period end; 1-30, 31-60, and 61-90 count "
                "days past due; over 90 means 91 or more days past due."
            ),
            "as_of": timezone.now().isoformat(),
            "coverage": {
                "completed_jobs": completed_current_count,
                "completed_jobs_with_final_price": completed_with_price,
                "completed_jobs_with_invoice": completed_with_invoice,
                "invoice_coverage_pct": invoice_coverage,
                "requests_with_customer_pct": customer_coverage,
                "paid_invoices_missing_paid_date": int(
                    paid_missing_date["count"] or 0
                ),
                "paid_invoices_missing_paid_date_value": _money(
                    paid_missing_date["total"]
                ),
            },
            "warnings": warnings,
            "unavailable": unavailable,
        },
    }
