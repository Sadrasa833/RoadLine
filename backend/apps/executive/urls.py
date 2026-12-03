from django.urls import path

from .views import (
    ExecutiveDashboardView,
    ExecutiveReportExportView,
    ExecutiveReportView,
)

urlpatterns = [
    path("dashboard/", ExecutiveDashboardView.as_view(), name="executive-dashboard"),
    path("report/", ExecutiveReportView.as_view(), name="executive-report"),
    path(
        "report/export/",
        ExecutiveReportExportView.as_view(),
        name="executive-report-export",
    ),
]
