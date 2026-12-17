from unittest.mock import patch

from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from apps.customers.models import Customer
from apps.notifications.models import Notification
from apps.requests.models import RequestStatusHistory, ServiceRequest
from apps.services.models import Service


class PublicContentAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)

    def setUp(self):
        self.client = APIClient()

    def test_company_settings_endpoint(self):
        response = self.client.get("/api/v1/site/")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["company_name"], "SAM Services Group")
        self.assertEqual(data["primary_phone"], "647-581-0088")
        self.assertEqual(data["street_address"], "642 Sheppard Ave East")
        self.assertEqual(data["city"], "Toronto")
        self.assertEqual(data["region"], "Ontario")
        self.assertEqual(data["postal_code"], "M2K 1B9")
        self.assertEqual(
            data["full_address"],
            "642 Sheppard Ave East, Toronto, ON M2K 1B9",
        )
        self.assertEqual(data["email"], "")
        self.assertEqual(data["hours"], {})
        self.assertTrue(data["is_configured"])

    def test_public_services_include_detail_and_related_faqs(self):
        response = self.client.get("/api/v1/services/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["count"], 14)

        response = self.client.get("/api/v1/services/fuel-delivery/")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["slug"], "fuel-delivery")
        self.assertGreaterEqual(len(data["faqs"]), 1)
        self.assertGreaterEqual(len(data["benefits"]), 1)
        self.assertGreaterEqual(len(data["related_services"]), 1)

    def test_public_fleet_areas_faqs_and_pages(self):
        self.assertEqual(self.client.get("/api/v1/fleet/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/service-areas/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/faqs/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/testimonials/").status_code, 200)
        response = self.client.get("/api/v1/pages/privacy-policy/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["title"], "Privacy Policy")

    def test_health_endpoint(self):
        response = self.client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")


class RequestAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.service = Service.objects.get(slug="car-medium-duty-towing-flatbed")

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.payload = {
            "service_slug": self.service.slug,
            "vehicle_type": "car",
            "vehicle_make": "Toyota",
            "vehicle_model": "Camry",
            "vehicle_year": 2022,
            "vehicle_condition": "not_running",
            "vehicle_details": "Low clearance sedan.",
            "service_details": {"vehicle_dimensions": "Sedan, approx. 16 ft long"},
            "pickup_address": "100 Queen Street West",
            "pickup_city": "Toronto",
            "pickup_postal_code": "M5H 2N2",
            "destination_unknown": True,
            "customer_name": "Alex Morgan",
            "customer_phone": "416-555-0123",
            "customer_email": "alex.morgan@example.com",
            "customer_notes": "Please call on arrival.",
            "request_type": "immediate",
            "consent": True,
            "client_request_id": "8a2f5f7e-6d2f-4d8d-9dc8-4b6e4d2d1111",
        }

    @patch("apps.requests.services.send_request_received_emails.delay")
    def test_create_request_persists_and_returns_reference(self, email_delay):
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(
                "/api/v1/requests/", self.payload, format="json"
            )
        self.assertEqual(response.status_code, 201, response.content)
        body = response.json()
        reference = body["request"]["reference"]
        self.assertRegex(reference, r"^SAM-\d{4}-[0-9A-Z]{5}-[0-9A-Z]{5}$")
        self.assertEqual(body["request"]["status"], "new")
        self.assertEqual(ServiceRequest.objects.count(), 1)
        self.assertEqual(RequestStatusHistory.objects.count(), 1)
        self.assertTrue(Notification.objects.filter(request__reference=reference).exists())
        self.assertTrue(
            Customer.objects.filter(email="alex.morgan@example.com").exists()
        )
        email_delay.assert_called_once()

    @patch("apps.requests.services.send_request_received_emails.delay")
    def test_duplicate_client_token_is_idempotent(self, email_delay):
        with self.captureOnCommitCallbacks(execute=True):
            first = self.client.post(
                "/api/v1/requests/", self.payload, format="json"
            )
            second = self.client.post(
                "/api/v1/requests/", self.payload, format="json"
            )
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(ServiceRequest.objects.count(), 1)
        email_delay.assert_called_once()

    def test_scheduled_request_requires_future_date(self):
        payload = {
            **self.payload,
            "client_request_id": "8a2f5f7e-6d2f-4d8d-9dc8-4b6e4d2d2222",
            "request_type": "scheduled",
            "scheduled_date": "2020-01-01",
            "scheduled_time_window": "morning",
        }
        response = self.client.post("/api/v1/requests/", payload, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["error"]["code"], "VALIDATION_ERROR")
        self.assertIn("scheduled_date", response.json()["error"]["details"])

    def test_destination_required_unless_unknown(self):
        payload = {
            **self.payload,
            "client_request_id": "8a2f5f7e-6d2f-4d8d-9dc8-4b6e4d2d3333",
            "destination_unknown": False,
            "destination_address": "",
            "destination_city": "",
        }
        response = self.client.post("/api/v1/requests/", payload, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn(
            "destination_address", response.json()["error"]["details"]
        )


class ContactAPITests(TestCase):
    def setUp(self):
        cache.clear()
        self.client = APIClient()

    @patch("apps.content.views.send_contact_notification.delay")
    def test_contact_message_is_saved(self, notification_delay):
        response = self.client.post(
            "/api/v1/contact/",
            {
                "name": "Jordan Lee",
                "email": "jordan@example.com",
                "phone": "416-555-0199",
                "subject": "Question about towing service",
                "message": "Can you transport a low-clearance vehicle?",
                "consent": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(Notification.objects.filter(kind="contact").exists())
        notification_delay.assert_called_once()

    def test_contact_requires_consent(self):
        response = self.client.post(
            "/api/v1/contact/",
            {
                "name": "Jordan Lee",
                "email": "jordan@example.com",
                "subject": "Question",
                "message": "Test message",
                "consent": False,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("consent", response.json()["error"]["details"])
