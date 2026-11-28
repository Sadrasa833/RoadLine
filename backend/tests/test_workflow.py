from decimal import Decimal
from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle, VehicleCategory
from apps.requests.models import ServiceRequest
from apps.services.models import Service


class AdminAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.user = User.objects.create_user(
            email="dispatcher@example.com",
            password="StrongTestPass!2026",
            first_name="Test",
            last_name="Dispatcher",
            role=User.Role.DISPATCHER,
            is_staff=True,
        )
        cls.service = Service.objects.get(slug="light-duty-towing")
        cls.driver = Driver.objects.filter(availability=Driver.Availability.AVAILABLE).first()
        cls.vehicle = Vehicle.objects.filter(
            availability=Vehicle.Availability.AVAILABLE
        ).first()
        cls.request = ServiceRequest.objects.create(
            service=cls.service,
            vehicle_type="car",
            pickup_address="200 Front Street",
            pickup_city="Toronto",
            destination_unknown=True,
            customer_name="Test Customer",
            customer_phone="416-555-0100",
            customer_email="customer@example.com",
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            consent=True,
            final_price=Decimal("150.00"),
        )

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def login(self):
        response = self.client.post(
            "/api/v1/auth/login/",
            {"email": "dispatcher@example.com", "password": "StrongTestPass!2026"},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        token = response.json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return response.json()

    def test_staff_login_and_anonymous_denial(self):
        anonymous = self.client.get("/api/v1/admin/dashboard/")
        self.assertIn(anonymous.status_code, (401, 403))
        login_data = self.login()
        self.assertEqual(login_data["user"]["role"], "dispatcher")
        dashboard = self.client.get("/api/v1/admin/dashboard/")
        self.assertEqual(dashboard.status_code, 200)
        self.assertGreaterEqual(dashboard.json()["totals"]["all"], 1)

    def test_logout_blacklists_refresh_without_access_token(self):
        login_data = self.login()
        refresh = login_data["refresh"]
        self.client.credentials()
        response = self.client.post(
            "/api/v1/auth/logout/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(response.status_code, 204, response.content)
        refreshed = self.client.post(
            "/api/v1/auth/refresh/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(refreshed.status_code, 401, refreshed.content)

    def test_admin_patch_cannot_change_workflow_status(self):
        self.login()
        response = self.client.patch(
            f"/api/v1/admin/requests/{self.request.id}/",
            {"status": ServiceRequest.Status.COMPLETED},
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.request.refresh_from_db()
        self.assertEqual(self.request.status, ServiceRequest.Status.NEW)

    def test_admin_request_list_search_and_detail(self):
        self.login()
        listing = self.client.get("/api/v1/admin/requests/?search=Test")
        self.assertEqual(listing.status_code, 200)
        self.assertGreaterEqual(listing.json()["count"], 1)
        detail = self.client.get(f"/api/v1/admin/requests/{self.request.id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.json()["reference"], self.request.reference)

    @patch("apps.requests.services.send_status_notification.delay")
    def test_valid_transitions_and_assignment(self, notification_delay):
        self.login()
        for to_status in ("pending_review", "confirmed"):
            with self.captureOnCommitCallbacks(execute=True):
                response = self.client.post(
                    f"/api/v1/admin/requests/{self.request.id}/transition/",
                    {"to_status": to_status, "note": "Test transition"},
                    format="json",
                )
            self.assertEqual(response.status_code, 200, response.content)

        response = self.client.post(
            f"/api/v1/admin/requests/{self.request.id}/assign-driver/",
            {
                "driver_id": str(self.driver.id),
                "vehicle_id": str(self.vehicle.id),
                "note": "Assigned for test",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["status"], "driver_assigned")
        self.driver.refresh_from_db()
        self.vehicle.refresh_from_db()
        self.assertEqual(self.driver.availability, Driver.Availability.ON_JOB)
        self.assertEqual(self.vehicle.availability, Vehicle.Availability.ON_JOB)

        tracking = self.client.get(
            f"/api/v1/requests/{self.request.reference}/?verification=0100"
        )
        self.assertEqual(tracking.status_code, 200, tracking.content)
        self.assertIn("*", tracking.json()["assigned_driver"]["name"])

        for next_status in ("en_route", "in_progress", "completed"):
            with self.captureOnCommitCallbacks(execute=True):
                completed = self.client.post(
                    f"/api/v1/admin/requests/{self.request.id}/transition/",
                    {"to_status": next_status, "note": "Moving the job forward"},
                    format="json",
                )
            self.assertEqual(completed.status_code, 200, completed.content)
        self.assertEqual(completed.json()["status"], "completed")
        self.driver.refresh_from_db()
        self.assertEqual(self.driver.availability, Driver.Availability.AVAILABLE)
        notification_delay.assert_called()

    def test_driver_cannot_be_assigned_to_two_active_jobs(self):
        self.login()
        second = ServiceRequest.objects.create(
            service=self.service,
            vehicle_type="car",
            pickup_address="300 Front Street",
            pickup_city="Toronto",
            destination_unknown=True,
            customer_name="Second Customer",
            customer_phone="416-555-0199",
            customer_email="second@example.com",
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            status=ServiceRequest.Status.CONFIRMED,
            consent=True,
        )
        self.request.status = ServiceRequest.Status.CONFIRMED
        self.request.save(update_fields=["status"])

        first = self.client.post(
            f"/api/v1/admin/requests/{self.request.id}/assign-driver/",
            {"driver_id": str(self.driver.id), "vehicle_id": str(self.vehicle.id)},
            format="json",
        )
        self.assertEqual(first.status_code, 200, first.content)

        second_response = self.client.post(
            f"/api/v1/admin/requests/{second.id}/assign-driver/",
            {"driver_id": str(self.driver.id), "vehicle_id": str(self.vehicle.id)},
            format="json",
        )
        self.assertEqual(second_response.status_code, 400)
        self.assertIn("driver_id", second_response.json()["error"]["details"])
        second.refresh_from_db()
        self.assertIsNone(second.assigned_driver)

    @patch("apps.requests.services.send_status_notification.delay")
    def test_invalid_transition_is_rejected(self, notification_delay):
        # API path produces the structured 400 envelope.
        self.login()
        response = self.client.post(
            f"/api/v1/admin/requests/{self.request.id}/transition/",
            {"to_status": "completed"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"]["code"], "VALIDATION_ERROR")
        notification_delay.assert_not_called()

    def test_completion_requires_final_price(self):
        self.login()
        self.request.final_price = None
        self.request.save(update_fields=["final_price"])
        self.request.status = ServiceRequest.Status.IN_PROGRESS
        self.request.save(update_fields=["status"])
        response = self.client.post(
            f"/api/v1/admin/requests/{self.request.id}/transition/",
            {"to_status": "completed"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("final_price", response.json()["error"]["details"])

    @patch("apps.requests.services.send_request_received_emails.delay")
    def test_assign_requires_confirmation(self, email_delay):
        self.login()
        response = self.client.post(
            f"/api/v1/admin/requests/{self.request.id}/assign-driver/",
            {"driver_id": str(self.driver.id), "vehicle_id": str(self.vehicle.id)},
            format="json",
        )
        self.assertEqual(response.status_code, 400)


class ReferenceAndModelTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.service = Service.objects.get(slug="light-duty-towing")

    def test_reference_is_unique_and_formatted(self):
        request_one = ServiceRequest.objects.create(
            service=self.service,
            vehicle_type="car",
            pickup_address="1 Test Street",
            pickup_city="Toronto",
            destination_unknown=True,
            customer_name="Person One",
            customer_phone="416-555-0111",
            customer_email="one@example.com",
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            consent=True,
        )
        request_two = ServiceRequest.objects.create(
            service=self.service,
            vehicle_type="car",
            pickup_address="2 Test Street",
            pickup_city="Toronto",
            destination_unknown=True,
            customer_name="Person Two",
            customer_phone="416-555-0112",
            customer_email="two@example.com",
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            consent=True,
        )
        self.assertNotEqual(request_one.reference, request_two.reference)
        self.assertRegex(request_one.reference, r"^RDL-\d{4}-[0-9A-Z]{5}-[0-9A-Z]{5}$")
        self.assertEqual(timezone.is_aware(request_one.created_at), True)

    def test_public_cannot_write_fleet(self):
        cache.clear()
        client = APIClient()
        category = VehicleCategory.objects.first()
        response = client.post(
            "/api/v1/fleet/",
            {
                "category": str(category.id),
                "name": "Unauthorized vehicle",
            },
            format="json",
        )
        self.assertIn(response.status_code, (401, 403, 405))

