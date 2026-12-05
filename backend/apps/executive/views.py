from __future__ import annotations

import ipaddress
import logging

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.exceptions import APIException
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.common.permissions import IsExecutiveStaff

from .dashboard import build_dashboard
from .models import ExecutiveAuditEvent
from .periods import parse_period, resolve_filters
from .reports import export_report_csv, report_parameters, report_queryset
from .serializers import ExecutiveReportRowSerializer

logger = logging.getLogger(__name__)


class AuditPersistenceUnavailable(APIException):
    status_code = 503
    default_detail = "Report export is temporarily unavailable."
    default_code = "AUDIT_UNAVAILABLE"


PERIOD_PARAMETERS = [
    OpenApiParameter(
        "preset",
        OpenApiTypes.STR,
        description="today, 7d, 30d, 90d, month, year, ytd, or custom.",
    ),
    OpenApiParameter("start_date", OpenApiTypes.DATE, description="Custom start date."),
    OpenApiParameter("end_date", OpenApiTypes.DATE, description="Custom end date."),
    OpenApiParameter("service", OpenApiTypes.STR, description="Service slug filter."),
    OpenApiParameter("city", OpenApiTypes.STR, description="Pickup city filter."),
]


class ExecutiveDashboardView(APIView):
    permission_classes = [IsExecutiveStaff]

    @extend_schema(
        parameters=PERIOD_PARAMETERS,
        responses={200: OpenApiTypes.OBJECT},
        description=(
            "Executive overview with financial, operational, fleet, driver, "
            "customer, insight, and data-quality sections."
        ),
    )
    def get(self, request):
        return Response(build_dashboard(request.query_params))


class ExecutiveReportView(generics.ListAPIView):
    permission_classes = [IsExecutiveStaff]
    serializer_class = ExecutiveReportRowSerializer

    @extend_schema(
        parameters=[
            *PERIOD_PARAMETERS,
            OpenApiParameter(
                "basis",
                OpenApiTypes.STR,
                description="created (default) or completed.",
            ),
            OpenApiParameter(
                "status",
                OpenApiTypes.STR,
                description="Optional service request status.",
            ),
        ]
    )
    def get_queryset(self):
        queryset, _, _, _, _ = report_queryset(self.request.query_params)
        return queryset

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()
        page = self.paginate_queryset(queryset)
        serializer = self.get_serializer(page, many=True)
        response = self.get_paginated_response(serializer.data)
        period, filters, basis, status_filter = report_parameters(
            request.query_params
        )
        response.data["period"] = period.as_dict()
        response.data["filters"] = {
            "selected": filters,
            "basis": basis,
            "status": status_filter,
        }
        return response


def _client_ip(request):
    forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
    candidate = (
        forwarded.split(",")[0].strip()
        if forwarded
        else request.META.get("REMOTE_ADDR", "")
    )
    if not candidate:
        return None
    try:
        return str(ipaddress.ip_address(candidate))
    except ValueError:
        return None


class ExecutiveReportExportView(APIView):
    permission_classes = [IsExecutiveStaff]

    @extend_schema(
        parameters=[
            *PERIOD_PARAMETERS,
            OpenApiParameter(
                "basis",
                OpenApiTypes.STR,
                description="created (default) or completed.",
            ),
            OpenApiParameter(
                "status",
                OpenApiTypes.STR,
                description="Optional service request status.",
            ),
        ],
        responses={(200, "text/csv"): OpenApiTypes.STR},
        description=(
            "CSV export of the executive summary and detailed request report. "
            "Excludes customer names, email addresses, phone numbers, and notes."
        ),
    )
    def get(self, request):
        response = export_report_csv(request.query_params)
        period = parse_period(request.query_params)
        filters = resolve_filters(request.query_params)
        basis = (request.query_params.get("basis") or "created").strip().lower()
        status_filter = (request.query_params.get("status") or "").strip()
        row_count = response.get("X-Report-Row-Count", "0")
        try:
            ExecutiveAuditEvent.objects.create(
                actor=request.user,
                action=ExecutiveAuditEvent.Action.REPORT_EXPORT,
                ip_address=_client_ip(request),
                metadata={
                    "period": period.as_dict(),
                    "filters": filters,
                    "basis": basis,
                    "status": status_filter,
                    "row_count": int(row_count),
                },
            )
        except Exception as exc:
            logger.exception("Unable to write executive export audit event")
            raise AuditPersistenceUnavailable() from exc
        return response
