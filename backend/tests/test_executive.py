import csv
import io
from datetime import datetime, time, timedelta
from decimal import Decimal
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.customers.models import Customer
from apps.drivers.models import Driver
from apps.executive.models import ExecutiveAuditEvent
from apps.fleet.models import Vehicle, VehicleCategory
from apps.requests.models import (
    Invoice,
    Quote,
    RequestStatusHistory,
    ServiceRequest,
)
from apps.services.models import Service


class ExecutiveDashboardTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user(
            email="executive-admin@example.com",
            password="StrongTestPass!2026",
            role=User.Role.ADMIN,
            is_staff=True,
        )
        cls.executive = User.objects.create_user(
            email="executive@example.com",
            password="StrongTestPass!2026",
            role=User.Role.EXECUTIVE,
            is_staff=True,
        )
        cls.dispatcher = User.objects.create_user(
            email="dispatcher@example.com",
            password="StrongTestPass!2026",
            role=User.Role.DISPATCHER,
            is_staff=True,
        )
        cls.editor = User.objects.create_user(
            email="editor@example.com",
            password="StrongTestPass!2026",
            role=User.Role.EDITOR,
            is_staff=True,
        )
        cls.today = timezone.localdate()
        cls.service_towing = Service.objects.create(
            title="Flatbed towing",
            slug="executive-flatbed-towing",
            category=Service.Category.TOWING,
            summary="Test towing",
            description="Test towing description",
        )
        cls.service_roadside = Service.objects.create(
            title="Roadside assist",
            slug="executive-roadside",
            category=Service.Category.ROADSIDE_ASSISTANCE,
            summary="Test roadside",
            description="Test roadside description",
        )
        cls.customer_one = Customer.objects.create(
            name="Alex Morgan",
            company="Morgan Logistics",
            email="alex@example.com",
            phone="416-555-0101",
        )
        cls.customer_two = Customer.objects.create(
            name="Jamie Chen",
            email="jamie@example.com",
            phone="416-555-0102",
        )
        cls.customer_three = Customer.objects.create(
            name="Priya Singh",
            email="priya@example.com",
            phone="416-555-0103",
        )
        cls.category = VehicleCategory.objects.create(
            name="Executive test trucks",
            slug="executive-test-trucks",
        )
        cls.vehicle = Vehicle.objects.create(
            category=cls.category,
            name="Truck 101",
            unit_number="EXEC-101",
            availability=Vehicle.Availability.AVAILABLE,
        )
        cls.driver = Driver.objects.create(
            full_name="Test Driver",
            phone="416-555-0110",
            availability=Driver.Availability.AVAILABLE,
        )

        cls.request_one = cls.make_request(
            service=cls.service_towing,
            customer=cls.customer_one,
            status=ServiceRequest.Status.COMPLETED,
            created_offset=-6,
            completed_offset=-4,
            final_price=Decimal("200.00"),
            city="Toronto",
            driver=cls.driver,
            vehicle=cls.vehicle,
        )
        cls.add_history(
            cls.request_one,
            ServiceRequest.Status.CONFIRMED,
            -5,
            hour=8,
        )
        cls.add_history(
            cls.request_one,
            ServiceRequest.Status.DRIVER_ASSIGNED,
            -4,
            hour=9,
        )
        cls.add_history(
            cls.request_one,
            ServiceRequest.Status.COMPLETED,
            -4,
            hour=12,
        )
        Invoice.objects.create(
            number="EXEC-1001",
            request=cls.request_one,
            billing_name="Morgan Logistics",
            billing_email="billing@example.com",
            subtotal=Decimal("180.00"),
            total=Decimal("180.00"),
            status=Invoice.Status.PAID,
            issued_on=cls.today - timedelta(days=5),
            paid_on=cls.today - timedelta(days=4),
        )
        Quote.objects.create(
            request=cls.request_one,
            version=1,
            amount=Decimal("200.00"),
            status=Quote.Status.ACCEPTED,
        )

        cls.request_two = cls.make_request(
            service=cls.service_towing,
            customer=cls.customer_two,
            status=ServiceRequest.Status.QUOTED,
            created_offset=-3,
            city="Toronto",
            estimated_price=Decimal("150.00"),
        )
        Quote.objects.create(
            request=cls.request_two,
            version=1,
            amount=Decimal("160.00"),
            status=Quote.Status.ACCEPTED,
        )
        Invoice.objects.create(
            number="EXEC-1002",
            request=cls.request_two,
            billing_name="Jamie Chen",
            billing_email="billing-jamie@example.com",
            subtotal=Decimal("50.00"),
            total=Decimal("50.00"),
            status=Invoice.Status.ISSUED,
            issued_on=cls.today - timedelta(days=2),
            due_on=cls.today - timedelta(days=1),
        )

        cls.request_three = cls.make_request(
            service=cls.service_towing,
            customer=cls.customer_one,
            status=ServiceRequest.Status.COMPLETED,
            created_offset=-40,
            completed_offset=-39,
            final_price=Decimal("100.00"),
            city="Toronto",
        )
        cls.add_history(
            cls.request_three,
            ServiceRequest.Status.CONFIRMED,
            -39,
            hour=8,
        )
        cls.add_history(
            cls.request_three,
            ServiceRequest.Status.COMPLETED,
            -39,
            hour=12,
        )
        Invoice.objects.create(
            number="EXEC-1003",
            request=cls.request_three,
            billing_name="Alex Morgan",
            billing_email="billing-alex@example.com",
            subtotal=Decimal("100.00"),
            total=Decimal("100.00"),
            status=Invoice.Status.PAID,
            issued_on=cls.today - timedelta(days=40),
            paid_on=cls.today - timedelta(days=39),
        )

        cls.request_four = cls.make_request(
            service=cls.service_roadside,
            customer=cls.customer_three,
            status=ServiceRequest.Status.CONFIRMED,
            created_offset=-4,
            city="Mississauga",
        )
        cls.add_history(
            cls.request_four,
            ServiceRequest.Status.CONFIRMED,
            -3,
            hour=8,
        )

        cls.request_five = cls.make_request(
            service=cls.service_towing,
            customer=cls.customer_one,
            status=ServiceRequest.Status.NEW,
            created_offset=-1,
            city="Toronto",
        )

        cls.request_six = cls.make_request(
            service=cls.service_towing,
            customer=cls.customer_two,
            status=ServiceRequest.Status.COMPLETED,
            created_offset=-6,
            completed_offset=-5,
            final_price=None,
            city="Toronto",
        )

    @classmethod
    def make_request(
        cls,
        *,
        service,
        customer,
        status,
        created_offset,
        completed_offset=None,
        final_price=None,
        city,
        driver=None,
        vehicle=None,
        estimated_price=None,
    ):
        request_obj = ServiceRequest.objects.create(
            service=service,
            customer=customer,
            status=status,
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            vehicle_type=ServiceRequest.VehicleType.CAR,
            pickup_address="100 Test Street",
            pickup_city=city,
            destination_unknown=True,
            customer_name=customer.name,
            customer_phone=customer.phone,
            customer_email=customer.email,
            consent=True,
            assigned_driver=driver,
            assigned_vehicle=vehicle,
            estimated_price=estimated_price,
            final_price=final_price,
        )
        created_at = cls.at(created_offset)
        completed_at = cls.at(completed_offset) if completed_offset else None
        ServiceRequest.objects.filter(pk=request_obj.pk).update(
            created_at=created_at,
            completed_at=completed_at,
        )
        request_obj.refresh_from_db()
        return request_obj

    @classmethod
    def add_history(cls, request_obj, to_status, offset, hour=12):
        history = RequestStatusHistory.objects.create(
            request=request_obj,
            from_status="",
            to_status=to_status,
        )
        RequestStatusHistory.objects.filter(pk=history.pk).update(
            created_at=cls.at(offset, hour)
        )

    @classmethod
    def at(cls, offset, hour=12):
        day = cls.today + timedelta(days=offset)
        return timezone.make_aware(
            datetime.combine(day, time(hour=hour)),
            timezone.get_current_timezone(),
        )

    def setUp(self):
        self.client = APIClient()

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def test_dashboard_uses_paid_invoices_for_revenue_and_keeps_quotes_separate(self):
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()

        self.assertEqual(data["currency"], "CAD")
        self.assertEqual(
            data["overview"]["collected_revenue"]["current"], "180.00"
        )
        self.assertEqual(
            data["overview"]["collected_revenue"]["previous"], "100.00"
        )
        self.assertEqual(data["overview"]["collected_revenue"]["change_pct"], 80.0)
        self.assertEqual(
            data["overview"]["completed_job_value"]["current"], "200.00"
        )
        self.assertEqual(data["overview"]["completed_jobs"]["current"], 2)
        self.assertEqual(data["overview"]["average_order_value"]["current"], "180.00")
        self.assertEqual(
            data["financial"]["accepted_quote_value"], "360.00"
        )
        self.assertEqual(
            data["financial"]["outstanding"]["total"], "50.00"
        )
        self.assertEqual(
            data["financial"]["outstanding"]["overdue_total"], "50.00"
        )
        self.assertEqual(
            data["data_quality"]["coverage"]["invoice_coverage_pct"], 50.0
        )
        self.assertTrue(
            any(
                item["metric"] == "Customer satisfaction"
                for item in data["data_quality"]["unavailable"]
            )
        )

    def test_operations_and_customer_metrics_are_computed_from_records(self):
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        data = response.json()

        self.assertEqual(data["operations"]["requests_created"]["current"], 5)
        self.assertEqual(data["operations"]["conversion_rate"]["current"], 40.0)
        self.assertEqual(data["operations"]["awaiting_confirmation"], 1)
        self.assertEqual(data["operations"]["awaiting_driver_assignment"], 1)
        self.assertEqual(
            data["operations"]["at_risk"]["unassigned_over_24h"]["count"], 1
        )
        self.assertEqual(data["customers"]["active_in_period"], 3)
        self.assertEqual(data["customers"]["new_in_period"], 2)
        self.assertEqual(data["customers"]["returning_in_period"], 1)
        self.assertEqual(data["customers"]["retention_rate"], 100.0)
        self.assertEqual(data["customers"]["top_customers"][0]["revenue"], "180.00")

    def test_awaiting_driver_excludes_confirmed_jobs_with_a_driver(self):
        self.make_request(
            service=self.service_towing,
            customer=self.customer_two,
            status=ServiceRequest.Status.CONFIRMED,
            created_offset=-5,
            city="Toronto",
            driver=self.driver,
            vehicle=self.vehicle,
        )
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()

        self.assertEqual(data["operations"]["awaiting_driver_assignment"], 1)
        self.assertEqual(
            data["operations"]["at_risk"]["unassigned_over_24h"]["count"], 1
        )

    def test_paid_invoice_without_paid_date_is_not_a_receivable(self):
        Invoice.objects.create(
            number="EXEC-MISSING-PAID-DATE",
            request=self.request_two,
            billing_name="Jamie Chen",
            billing_email="billing-jamie@example.com",
            subtotal=Decimal("25.00"),
            total=Decimal("25.00"),
            status=Invoice.Status.PAID,
            issued_on=self.today - timedelta(days=10),
            due_on=self.today - timedelta(days=5),
            paid_on=None,
        )
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()

        self.assertEqual(data["financial"]["outstanding"]["total"], "50.00")
        self.assertEqual(data["financial"]["outstanding"]["count"], 1)
        self.assertEqual(
            data["data_quality"]["coverage"]["paid_invoices_missing_paid_date"],
            1,
        )
        warning = next(
            item
            for item in data["data_quality"]["warnings"]
            if item["code"] == "missing_paid_on"
        )
        self.assertIn("excluded from receivables", warning["message"])

    def test_historical_receivables_include_invoices_paid_after_snapshot(self):
        Invoice.objects.create(
            number="EXEC-LATE-PAYMENT",
            request=self.request_two,
            billing_name="Jamie Chen",
            billing_email="billing-jamie@example.com",
            subtotal=Decimal("25.00"),
            total=Decimal("25.00"),
            status=Invoice.Status.PAID,
            issued_on=self.today - timedelta(days=60),
            due_on=self.today - timedelta(days=40),
            paid_on=self.today - timedelta(days=5),
        )
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()

        self.assertEqual(data["financial"]["outstanding"]["total"], "50.00")
        self.assertEqual(
            data["financial"]["previous_outstanding"]["total"], "25.00"
        )
        self.assertEqual(
            data["financial"]["previous_outstanding"]["overdue_total"], "25.00"
        )

    def test_invoice_aging_bucket_boundaries_are_explicit(self):
        for index, due_offset in enumerate(
            [None, 0, -1, -30, -31, -60, -61, -90, -91]
        ):
            Invoice.objects.create(
                number=f"EXEC-AGE-{index}",
                request=self.request_two,
                billing_name="Jamie Chen",
                billing_email="billing-jamie@example.com",
                subtotal=Decimal("10.00"),
                total=Decimal("10.00"),
                status=Invoice.Status.ISSUED,
                issued_on=self.today - timedelta(days=120),
                due_on=(
                    self.today + timedelta(days=due_offset)
                    if due_offset is not None
                    else None
                ),
            )
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        aging = {
            row["label"]: (row["count"], row["total"])
            for row in response.json()["financial"]["invoice_aging"]
        }

        self.assertEqual(aging["Not due / no due date"], (2, "20.00"))
        self.assertEqual(aging["1-30 days overdue"], (3, "70.00"))
        self.assertEqual(aging["31-60 days overdue"], (2, "20.00"))
        self.assertEqual(aging["61-90 days overdue"], (2, "20.00"))
        self.assertEqual(aging["Over 90 days overdue"], (1, "10.00"))

    def test_availability_snapshot_scope_is_labelled(self):
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()

        self.assertEqual(data["fleet"]["availability_scope"], "company_wide")
        self.assertIn("all active vehicles", data["fleet"]["availability_note"])
        self.assertEqual(data["drivers"]["availability_scope"], "company_wide")
        self.assertIn("all active drivers", data["drivers"]["availability_note"])

    def test_custom_range_and_service_filter_are_applied(self):
        self.authenticate(self.executive)
        start = (self.today - timedelta(days=4)).isoformat()
        end = self.today.isoformat()
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/",
            {
                "start_date": start,
                "end_date": end,
                "service": self.service_roadside.slug,
            },
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["period"]["preset"], "custom")
        self.assertEqual(data["operations"]["requests_created"]["current"], 1)
        self.assertEqual(data["filters"]["selected"]["service"], self.service_roadside.slug)

    def test_invalid_range_and_filters_return_validation_errors(self):
        self.authenticate(self.executive)
        reversed_range = self.client.get(
            "/api/v1/admin/executive/dashboard/",
            {
                "start_date": self.today.isoformat(),
                "end_date": (self.today - timedelta(days=1)).isoformat(),
            },
        )
        self.assertEqual(reversed_range.status_code, 400)
        invalid_service = self.client.get(
            "/api/v1/admin/executive/dashboard/?service=does-not-exist"
        )
        self.assertEqual(invalid_service.status_code, 400)

    def test_executive_endpoints_are_restricted_server_side(self):
        for path in (
            "/api/v1/admin/executive/dashboard/",
            "/api/v1/admin/executive/report/",
            "/api/v1/admin/executive/report/export/",
        ):
            self.client.force_authenticate(user=None)
            anonymous = self.client.get(path)
            self.assertIn(anonymous.status_code, (401, 403), path)

            self.authenticate(self.dispatcher)
            dispatcher = self.client.get(path)
            self.assertEqual(dispatcher.status_code, 403, path)

            self.authenticate(self.editor)
            editor = self.client.get(path)
            self.assertEqual(editor.status_code, 403, path)

            self.authenticate(self.executive)
            allowed = self.client.get(path)
            self.assertEqual(allowed.status_code, 200, (path, allowed.content))

            self.authenticate(self.admin)
            admin = self.client.get(path)
            self.assertEqual(admin.status_code, 200, (path, admin.content))

    def test_report_pagination_and_csv_export_are_safe(self):
        self.authenticate(self.executive)
        report = self.client.get(
            "/api/v1/admin/executive/report/?preset=30d&page_size=2"
        )
        self.assertEqual(report.status_code, 200, report.content)
        report_data = report.json()
        self.assertEqual(report_data["count"], 5)
        self.assertEqual(len(report_data["results"]), 2)
        self.assertEqual(report_data["period"]["preset"], "30d")
        self.assertNotIn("customer_email", report_data["results"][0])
        self.assertNotIn("customer_phone", report_data["results"][0])

        export = self.client.get(
            "/api/v1/admin/executive/report/export/?preset=30d"
        )
        self.assertEqual(export.status_code, 200, export.content)
        self.assertIn("text/csv", export["Content-Type"])
        self.assertIn("attachment;", export["Content-Disposition"])
        content = export.content.decode()
        self.assertIn("Collected revenue", content)
        self.assertIn("Paid invoice total", content)
        self.assertNotIn("alex@example.com", content)
        self.assertNotIn("416-555-0101", content)
        self.assertTrue(
            ExecutiveAuditEvent.objects.filter(
                actor=self.executive,
                action=ExecutiveAuditEvent.Action.REPORT_EXPORT,
            ).exists()
        )

    def test_export_fails_closed_when_audit_persistence_fails(self):
        self.authenticate(self.executive)
        with patch.object(
            ExecutiveAuditEvent.objects,
            "create",
            side_effect=RuntimeError("audit store unavailable"),
        ):
            export = self.client.get(
                "/api/v1/admin/executive/report/export/?preset=30d"
            )

        self.assertEqual(export.status_code, 503, export.content)
        self.assertEqual(export["Content-Type"], "application/json")
        self.assertNotIn("Content-Disposition", export)
        self.assertEqual(export.json()["error"]["code"], "AUDIT_UNAVAILABLE")
        self.assertFalse(
            ExecutiveAuditEvent.objects.filter(
                action=ExecutiveAuditEvent.Action.REPORT_EXPORT
            ).exists()
        )

    def test_csv_export_neutralizes_formula_cells(self):
        ServiceRequest.objects.filter(pk=self.request_two.pk).update(
            pickup_city="=1+1"
        )
        Service.objects.filter(pk=self.service_towing.pk).update(title="+1+1")
        self.authenticate(self.executive)

        export = self.client.get(
            "/api/v1/admin/executive/report/export/?preset=30d"
        )
        self.assertEqual(export.status_code, 200, export.content)
        cells = [
            cell
            for row in csv.reader(io.StringIO(export.content.decode()))
            for cell in row
        ]
        self.assertIn("'=1+1", cells)
        self.assertIn("'+1+1", cells)
        self.assertNotIn("=1+1", cells)
        self.assertNotIn("+1+1", cells)

    def test_empty_period_returns_zeroed_metrics_without_fabrication(self):
        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/",
            {"start_date": "2020-01-01", "end_date": "2020-01-31"},
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["overview"]["collected_revenue"]["current"], "0.00")
        self.assertEqual(data["overview"]["completed_jobs"]["current"], 0)
        self.assertIsNone(data["overview"]["average_order_value"]["current"])
        self.assertTrue(
            any(item["id"] == "no-activity" for item in data["insights"])
        )

    def test_timezone_boundaries_include_local_start_day(self):
        request_obj = self.make_request(
            service=self.service_towing,
            customer=self.customer_three,
            status=ServiceRequest.Status.NEW,
            created_offset=-2,
            city="Toronto",
        )
        start = self.today - timedelta(days=2)
        local_start = timezone.make_aware(
            datetime.combine(start, time(0, 30)),
            timezone.get_current_timezone(),
        )
        ServiceRequest.objects.filter(pk=request_obj.pk).update(
            created_at=local_start
        )
        previous_day = timezone.make_aware(
            datetime.combine(start - timedelta(days=1), time(23, 30)),
            timezone.get_current_timezone(),
        )
        excluded = self.make_request(
            service=self.service_towing,
            customer=self.customer_three,
            status=ServiceRequest.Status.NEW,
            created_offset=-3,
            city="Toronto",
        )
        ServiceRequest.objects.filter(pk=excluded.pk).update(
            created_at=previous_day
        )

        self.authenticate(self.executive)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/",
            {
                "start_date": start.isoformat(),
                "end_date": self.today.isoformat(),
            },
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["operations"]["requests_created"]["current"], 2)
