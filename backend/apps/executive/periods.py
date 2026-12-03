"""Date-range and filter parsing for executive analytics.

All request timestamps are filtered with timezone-aware boundaries in the
project timezone.  Invoice date fields are calendar dates and are filtered
directly.
"""
from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.services.models import Service

MAX_RANGE_DAYS = 1825

PRESET_LABELS = {
    "today": ("Today", "Yesterday"),
    "7d": ("Last 7 days", "Previous 7 days"),
    "30d": ("Last 30 days", "Previous 30 days"),
    "90d": ("Last 90 days", "Previous 90 days"),
    "month": ("Month to date", "Previous month to date"),
    "year": ("Year to date", "Previous year to date"),
    "ytd": ("Year to date", "Previous year to date"),
}


@dataclass(frozen=True)
class DatePeriod:
    preset: str
    start: date
    end: date
    previous_start: date
    previous_end: date
    label: str
    comparison_label: str

    @property
    def days(self) -> int:
        return (self.end - self.start).days + 1

    def as_dict(self) -> dict:
        return {
            "preset": self.preset,
            "start": self.start.isoformat(),
            "end": self.end.isoformat(),
            "days": self.days,
            "label": self.label,
            "comparison_label": self.comparison_label,
            "previous": {
                "start": self.previous_start.isoformat(),
                "end": self.previous_end.isoformat(),
                "days": (self.previous_end - self.previous_start).days + 1,
            },
        }


def _parse_iso_date(value: str, field: str) -> date:
    try:
        return date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValidationError(
            {field: "Use an ISO date in YYYY-MM-DD format."}
        ) from None


def _month_end(value: date) -> date:
    return value.replace(
        day=calendar.monthrange(value.year, value.month)[1]
    )


def _previous_month_to_date(today: date) -> tuple[date, date]:
    previous_month_end = today.replace(day=1) - timedelta(days=1)
    previous_start = previous_month_end.replace(day=1)
    previous_end = previous_start.replace(
        day=min(today.day, calendar.monthrange(
            previous_start.year, previous_start.month
        )[1])
    )
    return previous_start, previous_end


def _previous_year_to_date(today: date) -> tuple[date, date]:
    previous_year = today.year - 1
    previous_start = date(previous_year, 1, 1)
    previous_end = date(
        previous_year,
        today.month,
        min(
            today.day,
            calendar.monthrange(previous_year, today.month)[1],
        ),
    )
    return previous_start, previous_end


def parse_period(params) -> DatePeriod:
    today = timezone.localdate()
    raw_start = (params.get("start_date") or "").strip()
    raw_end = (params.get("end_date") or "").strip()
    requested_preset = (params.get("preset") or "").strip().lower()

    if raw_start or raw_end:
        if not (raw_start and raw_end):
            raise ValidationError(
                {"end_date": "Provide both start_date and end_date."}
            )
        start = _parse_iso_date(raw_start, "start_date")
        end = _parse_iso_date(raw_end, "end_date")
        if start > end:
            raise ValidationError(
                {"end_date": "The end date must be on or after the start date."}
            )
        if end > today:
            raise ValidationError(
                {"end_date": "The end date cannot be in the future."}
            )
        if (end - start).days + 1 > MAX_RANGE_DAYS:
            raise ValidationError(
                {"start_date": "Select a range of five years or less."}
            )
        previous_end = start - timedelta(days=1)
        previous_start = previous_end - timedelta(days=(end - start).days)
        return DatePeriod(
            preset="custom",
            start=start,
            end=end,
            previous_start=previous_start,
            previous_end=previous_end,
            label=f"{start:%b} {start.day}, {start.year} - {end:%b} {end.day}, {end.year}",
            comparison_label=(
                f"Previous {(end - start).days + 1} days"
            ),
        )

    preset = requested_preset or "30d"
    if preset not in {*PRESET_LABELS, "custom"}:
        raise ValidationError(
            {
                "preset": (
                    "Choose today, 7d, 30d, 90d, month, year, ytd, or "
                    "a custom start_date/end_date range."
                )
            }
        )

    if preset == "custom":
        raise ValidationError(
            {"start_date": "Custom ranges require start_date and end_date."}
        )

    if preset == "today":
        start = end = today
        previous_start = previous_end = today - timedelta(days=1)
    elif preset == "month":
        start = today.replace(day=1)
        end = today
        previous_start, previous_end = _previous_month_to_date(today)
    elif preset in {"year", "ytd"}:
        start = today.replace(month=1, day=1)
        end = today
        previous_start, previous_end = _previous_year_to_date(today)
    else:
        offsets = {"7d": 6, "30d": 29, "90d": 89}
        start = today - timedelta(days=offsets[preset])
        end = today
        span = (end - start).days + 1
        previous_end = start - timedelta(days=1)
        previous_start = previous_end - timedelta(days=span - 1)

    if start > end:
        raise ValidationError(
            {"start_date": "The start date must be on or before the end date."}
        )
    if (end - start).days + 1 > MAX_RANGE_DAYS:
        raise ValidationError(
            {"start_date": "Select a range of five years or less."}
        )

    label, comparison_label = PRESET_LABELS[preset]
    return DatePeriod(
        preset=preset,
        start=start,
        end=end,
        previous_start=previous_start,
        previous_end=previous_end,
        label=label,
        comparison_label=comparison_label,
    )


def day_start(value: date) -> datetime:
    return timezone.make_aware(
        datetime.combine(value, time.min),
        timezone.get_current_timezone(),
    )


def day_end_exclusive(value: date) -> datetime:
    return day_start(value + timedelta(days=1))


def local_bounds(start: date, end: date) -> tuple[datetime, datetime]:
    return day_start(start), day_end_exclusive(end)


def resolve_filters(params) -> dict:
    service = (params.get("service") or "").strip()
    city = (params.get("city") or "").strip()
    if service and not Service.objects.filter(slug=service).exists():
        raise ValidationError({"service": "Choose a valid service."})
    if len(city) > 100:
        raise ValidationError({"city": "Choose a valid pickup city."})
    return {"service": service or None, "city": city or None}


def apply_request_filters(queryset, filters: dict, prefix: str = ""):
    service = filters.get("service")
    city = filters.get("city")
    if service:
        queryset = queryset.filter(**{f"{prefix}service__slug": service})
    if city:
        queryset = queryset.filter(**{f"{prefix}pickup_city__iexact": city})
    return queryset


def apply_invoice_filters(queryset, filters: dict):
    service = filters.get("service")
    city = filters.get("city")
    if service:
        queryset = queryset.filter(request__service__slug=service)
    if city:
        queryset = queryset.filter(request__pickup_city__iexact=city)
    return queryset
