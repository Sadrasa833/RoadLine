from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.notifications.tasks import (
    send_request_received_emails,
    send_tracking_verification_email,
)
from apps.requests.models import Invoice, ServiceRequest
from apps.services.catalog import (
    ACTIVE_CATEGORY_KEYS,
    CATALOG_SLUG_SET,
    CATEGORY_DEFINITIONS,
    SAM_SERVICE_CATALOG,
)
from apps.services.models import Service

EXPECTED_CATALOG = {
    "roadside_assistance": [
        ("fuel-delivery", "Fuel Delivery"),
        ("tire-services", "Tire Services"),
        ("battery-services", "Battery Services"),
        ("lockouts", "Lockouts"),
    ],
    "towing": [
        (
            "car-medium-duty-towing-flatbed",
            "Car and Medium-Duty Vehicle Towing (Flatbed)",
        ),
        ("boats-jet-skis-towing", "Boats & Jet Skis Towing"),
        (
            "containers-cargo-utility-trailer-towing",
            "Containers, Cargo & Utility Trailer Towing",
        ),
        ("motorcycle-towing", "Motorcycle Towing"),
    ],
    "transportation": [
        ("forklift", "Forklift"),
        ("bobcat", "Bobcat"),
        ("tractors", "Tractors"),
        ("machinery", "Machinery"),
        ("stone-slabs", "Stone & Slabs"),
        ("box-sea-containers", "Box & Sea Containers (up to 24 ft)"),
    ],
}


def _all_catalog_payloads():
    destination = {
        "destination_address": "200 Front Street West",
        "destination_city": "Toronto",
    }
    return [
        ("fuel-delivery", {"fuel_type": "regular"}, {}),
        ("tire-services", {"tire_issue": "flat_tire"}, {}),
        ("battery-services", {"battery_issue": "dead_battery"}, {}),
        ("lockouts", {}, {"vehicle_type": "car"}),
        (
            "car-medium-duty-towing-flatbed",
            {"vehicle_dimensions": "Sedan, approx. 16 ft"},
            {"vehicle_type": "car", **destination},
        ),
        (
            "boats-jet-skis-towing",
            {
                "watercraft_type": "boat",
                "watercraft_length": "18 ft",
                "trailer_included": "yes",
            },
            destination,
        ),
        (
            "containers-cargo-utility-trailer-towing",
            {
                "load_type": "utility_trailer",
                "load_dimensions": "10 ft x 6 ft",
                "load_weight": "2,000 lb",
            },
            destination,
        ),
        (
            "motorcycle-towing",
            {"motorcycle_condition": "running"},
            {"vehicle_type": "motorcycle", **destination},
        ),
        (
            "forklift",
            {
                "equipment_dimensions": "8 ft x 4 ft x 7 ft",
                "equipment_weight": "9,000 lb",
                "equipment_operational": "yes",
                "transport_details": "Forklift loads from dock level.",
            },
            destination,
        ),
        (
            "bobcat",
            {
                "equipment_dimensions": "11 ft x 6 ft x 7 ft",
                "equipment_weight": "7,500 lb",
                "equipment_operational": "yes",
                "transport_details": "Skid-steer with standard bucket.",
                "attachment_details": "Bucket and forks.",
            },
            destination,
        ),
        (
            "tractors",
            {
                "equipment_dimensions": "12 ft x 6 ft x 8 ft",
                "equipment_weight": "6,000 lb",
                "equipment_operational": "yes",
                "transport_details": "Rolling chassis, ramp access available.",
            },
            destination,
        ),
        (
            "machinery",
            {
                "equipment_dimensions": "10 ft x 5 ft x 6 ft",
                "equipment_weight": "8,000 lb",
                "equipment_operational": "no",
                "transport_details": "Loading dock with forklift available.",
            },
            destination,
        ),
        (
            "stone-slabs",
            {
                "load_dimensions": "10 ft x 5 ft x 2 in",
                "load_weight": "3,000 lb",
                "cargo_details": "Six granite slabs, bundled and crated.",
            },
            destination,
        ),
        (
            "box-sea-containers",
            {
                "container_type": "box",
                "container_length_ft": "20",
                "container_weight": "8,000 lb including cargo",
                "cargo_details": "Household goods secured inside container.",
            },
            destination,
        ),
    ]


class CatalogDefinitionTests(TestCase):
    def test_exact_three_active_categories_and_fourteen_services(self):
        self.assertEqual(
            [item["key"] for item in CATEGORY_DEFINITIONS],
            ["roadside_assistance", "towing", "transportation"],
        )
        self.assertEqual(ACTIVE_CATEGORY_KEYS, tuple(EXPECTED_CATALOG))
        self.assertEqual(len(SAM_SERVICE_CATALOG), 14)
        self.assertEqual(
            _all_catalog_payloads()[0][0:1],
            ("fuel-delivery",),
        )

        listed = {}
        for item in SAM_SERVICE_CATALOG:
            listed.setdefault(item["category"], []).append(
                (item["slug"], item["title"])
            )
        self.assertEqual(listed, EXPECTED_CATALOG)
        self.assertEqual(len(CATALOG_SLUG_SET), 14)

        category_text = {
            item["key"]: item["description"] for item in CATEGORY_DEFINITIONS
        }
        self.assertEqual(
            category_text["transportation"],
            "Transportation services up to 12,000 lb.",
        )

    def test_service_category_choices_include_legacy_only_as_history_bucket(self):
        choices = dict(Service.Category.choices)
        self.assertEqual(
            choices,
            {
                "roadside_assistance": "Roadside Assistance",
                "towing": "Towing Services",
                "transportation": "Transportation",
                "legacy": "Legacy / uncategorized",
            },
        )


class SeededPublicCatalogTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)

    def setUp(self):
        self.client = APIClient()

    def test_public_catalog_exposes_exactly_the_sam_catalog(self):
        response = self.client.get("/api/v1/services/")
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["count"], 14)
        expected = {
            (slug, title, category)
            for category, services in EXPECTED_CATALOG.items()
            for slug, title in services
        }
        actual = {
            (row["slug"], row["title"], row["category"]) for row in data["results"]
        }
        self.assertEqual(actual, expected)
        self.assertNotIn(b"roadline", response.content.lower())

        for category, services in EXPECTED_CATALOG.items():
            filtered = self.client.get(f"/api/v1/services/?category={category}")
            self.assertEqual(filtered.status_code, 200)
            self.assertEqual(filtered.json()["count"], len(services), category)
        legacy = self.client.get("/api/v1/services/?category=legacy")
        self.assertEqual(legacy.json()["count"], 0)

    def test_each_catalog_detail_has_sam_specific_content_and_faqs(self):
        for slug, _title in [
            pair for services in EXPECTED_CATALOG.values() for pair in services
        ]:
            with self.subTest(slug=slug):
                response = self.client.get(f"/api/v1/services/{slug}/")
                self.assertEqual(response.status_code, 200, response.content)
                data = response.json()
                self.assertEqual(data["slug"], slug)
                self.assertGreaterEqual(len(data["faqs"]), 1)
                self.assertGreaterEqual(len(data["benefits"]), 1)
                self.assertGreaterEqual(len(data["related_services"]), 1)
                self.assertNotIn("roadline", data["description"].lower())
                for related in data["related_services"]:
                    self.assertIn(related["slug"], CATALOG_SLUG_SET)

    def test_old_catalog_slugs_are_not_public(self):
        for slug in (
            "flatbed-towing",
            "light-duty-towing",
            "heavy-duty-towing",
            "roadside-assistance",
            "accident-recovery",
            "vehicle-recovery",
            "motorcycle-transportation",
            "rv-transportation",
            "equipment-transportation",
            "heavy-equipment-transportation",
            "container-transportation",
        ):
            response = self.client.get(f"/api/v1/services/{slug}/")
            self.assertEqual(response.status_code, 404, slug)

    def test_company_settings_show_only_supplied_sam_contact_facts(self):
        response = self.client.get("/api/v1/site/")
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        self.assertEqual(data["company_name"], "SAM Services Group")
        self.assertEqual(data["primary_phone"], "647-581-0088")
        self.assertEqual(data["emergency_phone"], "")
        self.assertEqual(data["email"], "")
        self.assertEqual(data["hours"], {})
        self.assertEqual(data["social_links"], {})
        self.assertEqual(data["street_address"], "642 Sheppard Ave East")
        self.assertEqual(data["city"], "Toronto")
        self.assertEqual(data["region"], "Ontario")
        self.assertEqual(data["postal_code"], "M2K 1B9")
        self.assertEqual(
            data["full_address"],
            "642 Sheppard Ave East, Toronto, ON M2K 1B9",
        )
        body = response.content.decode().lower()
        for old in ("roadline", "555-0147", "555-0199", "roadline.example"):
            self.assertNotIn(old, body)

    def test_seed_marks_non_catalog_services_legacy_and_keeps_them(self):
        legacy = Service.objects.create(
            title="Historical Custom Service",
            slug="historical-custom-service",
            category=Service.Category.TOWING,
            summary="Historical record only.",
            description="Historical record only.",
            is_active=True,
        )
        call_command("seed_content", verbosity=0)
        legacy.refresh_from_db()
        self.assertEqual(legacy.title, "Historical Custom Service")
        self.assertFalse(legacy.is_active)
        self.assertTrue(legacy.is_legacy)
        self.assertEqual(legacy.category, Service.Category.LEGACY)
        self.assertEqual(
            Service.objects.filter(is_active=True, is_legacy=False).count(), 14
        )


class ConditionalRequestValidationTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def base_payload(self, service_slug, service_details=None, **overrides):
        payload = {
            "service_slug": service_slug,
            "pickup_address": "100 Queen Street West",
            "pickup_city": "Toronto",
            "customer_name": "Alex Morgan",
            "customer_phone": "416-555-0123",
            "customer_email": "alex.morgan@example.com",
            "request_type": "immediate",
            "consent": True,
            "service_details": service_details or {},
        }
        payload.update(overrides)
        return payload

    @patch("apps.requests.services.send_request_received_emails.delay")
    def test_every_catalog_service_accepts_only_its_relevant_details(
        self, email_delay
    ):
        for slug, details, extras in _all_catalog_payloads():
            with self.subTest(slug=slug):
                cache.clear()
                service = Service.objects.get(slug=slug)
                self.assertTrue(service.is_active)
                self.assertFalse(service.is_legacy)
                response = self.client.post(
                    "/api/v1/requests/",
                    self.base_payload(slug, details, **extras),
                    format="json",
                )
                self.assertEqual(response.status_code, 201, response.content)
                request_obj = ServiceRequest.objects.get(
                    reference=response.json()["request"]["reference"]
                )
                self.assertEqual(request_obj.service, service)
                self.assertEqual(request_obj.service_details, details)

    @patch("apps.requests.services.send_request_received_emails.delay")
    def test_roadside_services_do_not_require_destination_or_vehicle_type(
        self, email_delay
    ):
        for slug, details in (
            ("fuel-delivery", {"fuel_type": "regular"}),
            ("tire-services", {"tire_issue": "flat_tire"}),
            ("battery-services", {"battery_issue": "dead_battery"}),
        ):
            with self.subTest(slug=slug):
                cache.clear()
                payload = self.base_payload(slug, details)
                payload.pop("vehicle_type", None)
                response = self.client.post(
                    "/api/v1/requests/", payload, format="json"
                )
                self.assertEqual(response.status_code, 201, response.content)
                request_obj = ServiceRequest.objects.get(
                    reference=response.json()["request"]["reference"]
                )
                self.assertEqual(request_obj.destination_address, "")
                self.assertEqual(request_obj.vehicle_type, "other")

    def test_missing_service_specific_fields_are_rejected(self):
        cases = [
            ("fuel-delivery", {}, "fuel_type"),
            ("tire-services", {}, "tire_issue"),
            ("battery-services", {}, "battery_issue"),
            ("lockouts", {}, "vehicle_type"),
            (
                "car-medium-duty-towing-flatbed",
                {"vehicle_dimensions": "Sedan, 16 ft"},
                "destination_address",
            ),
            (
                "boats-jet-skis-towing",
                {"watercraft_type": "boat", "trailer_included": "yes"},
                "watercraft_length",
            ),
            (
                "containers-cargo-utility-trailer-towing",
                {
                    "load_type": "utility_trailer",
                    "load_weight": "2,000 lb",
                },
                "load_dimensions",
            ),
            (
                "forklift",
                {
                    "equipment_dimensions": "8 x 4 x 7 ft",
                    "equipment_weight": "9,000 lb",
                    "equipment_operational": "yes",
                },
                "transport_details",
            ),
            (
                "stone-slabs",
                {"load_dimensions": "10 x 5 ft", "load_weight": "3,000 lb"},
                "cargo_details",
            ),
            (
                "box-sea-containers",
                {
                    "container_type": "box",
                    "container_length_ft": "20",
                    "container_weight": "8,000 lb",
                },
                "cargo_details",
            ),
        ]
        for slug, details, missing_field in cases:
            with self.subTest(slug=slug, missing=missing_field):
                cache.clear()
                response = self.client.post(
                    "/api/v1/requests/",
                    self.base_payload(slug, details),
                    format="json",
                )
                self.assertEqual(response.status_code, 400, response.content)
                self.assertEqual(
                    response.json()["error"]["code"], "VALIDATION_ERROR"
                )
                self.assertIn(missing_field, response.content.decode())

    def test_destination_required_for_towing_unless_marked_unknown(self):
        base = self.base_payload(
            "car-medium-duty-towing-flatbed",
            {"vehicle_dimensions": "Sedan, approx. 16 ft"},
            vehicle_type="car",
        )
        response = self.client.post("/api/v1/requests/", base, format="json")
        self.assertEqual(response.status_code, 400, response.content)
        self.assertIn("destination_address", response.content.decode())

        unknown = {**base, "destination_unknown": True}
        with patch(
            "apps.requests.services.send_request_received_emails.delay"
        ):
            response = self.client.post(
                "/api/v1/requests/", unknown, format="json"
            )
        self.assertEqual(response.status_code, 201, response.content)

    def test_equipment_dimensions_and_operational_status_required(self):
        base = self.base_payload(
            "forklift",
            {
                "equipment_dimensions": "8 x 4 x 7 ft",
                "equipment_weight": "9,000 lb",
                "transport_details": "Dock level loading.",
            },
            destination_address="200 Front Street West",
            destination_city="Toronto",
        )
        missing_status = self.client.post("/api/v1/requests/", base, format="json")
        self.assertEqual(missing_status.status_code, 400)
        self.assertIn("equipment_operational", missing_status.content.decode())

        base["service_details"]["equipment_operational"] = "not_sure"
        with patch(
            "apps.requests.services.send_request_received_emails.delay"
        ):
            valid = self.client.post("/api/v1/requests/", base, format="json")
        self.assertEqual(valid.status_code, 201, valid.content)

    def test_container_length_is_capped_at_twenty_four_feet(self):
        base = self.base_payload(
            "box-sea-containers",
            {
                "container_type": "sea",
                "container_length_ft": "25",
                "container_weight": "8,000 lb",
                "cargo_details": "Tools and equipment.",
            },
            destination_address="200 Front Street West",
            destination_city="Toronto",
        )
        too_long = self.client.post("/api/v1/requests/", base, format="json")
        self.assertEqual(too_long.status_code, 400, too_long.content)
        self.assertIn("24", too_long.content.decode())

        base["service_details"]["container_length_ft"] = "24"
        with patch(
            "apps.requests.services.send_request_received_emails.delay"
        ):
            valid = self.client.post("/api/v1/requests/", base, format="json")
        self.assertEqual(valid.status_code, 201, valid.content)

    def test_unexpected_detail_field_and_invalid_choice_are_rejected(self):
        cache.clear()
        extra = self.client.post(
            "/api/v1/requests/",
            self.base_payload(
                "fuel-delivery",
                {"fuel_type": "regular", "tire_issue": "flat_tire"},
            ),
            format="json",
        )
        self.assertEqual(extra.status_code, 400, extra.content)
        self.assertIn("tire_issue", extra.content.decode())

        cache.clear()
        invalid = self.client.post(
            "/api/v1/requests/",
            self.base_payload("fuel-delivery", {"fuel_type": "coal"}),
            format="json",
        )
        self.assertEqual(invalid.status_code, 400, invalid.content)
        self.assertIn("fuel_type", invalid.content.decode())

    def test_inactive_legacy_and_non_catalog_services_are_rejected(self):
        legacy = Service.objects.create(
            title="Legacy Towing",
            slug="legacy-towing",
            category=Service.Category.LEGACY,
            summary="Legacy record.",
            description="Legacy record.",
            is_active=False,
            is_legacy=True,
        )
        response = self.client.post(
            "/api/v1/requests/",
            self.base_payload("legacy-towing", {}),
            format="json",
        )
        self.assertEqual(response.status_code, 400, response.content)
        self.assertEqual(response.json()["error"]["code"], "VALIDATION_ERROR")

        # Even an accidentally reactivated non-catalog service is not an
        # acceptable new public selection.
        legacy.is_active = True
        legacy.save(update_fields=["is_active", "updated_at"])
        response = self.client.post(
            "/api/v1/requests/",
            self.base_payload("legacy-towing", {}),
            format="json",
        )
        self.assertEqual(response.status_code, 400, response.content)


class LegacyHistoryReadabilityTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.admin = User.objects.create_user(
            email="sam-admin@example.com",
            password="StrongTestPass!2026",
            role=User.Role.ADMIN,
            is_staff=True,
        )

    def setUp(self):
        cache.clear()
        self.client = APIClient()
        self.legacy_service = Service.objects.create(
            title="Flatbed Towing (Historic)",
            slug="historic-flatbed-towing",
            category=Service.Category.LEGACY,
            summary="Retained historic service.",
            description="Retained historic service.",
            is_active=False,
            is_legacy=True,
        )
        self.today = timezone.localdate()
        self.historical_request = ServiceRequest.objects.create(
            reference="RDL-2025-LEGACY-0001",
            service=self.legacy_service,
            vehicle_type="car",
            pickup_address="100 Queen Street West",
            pickup_city="Toronto",
            destination_address="200 Front Street West",
            destination_city="Toronto",
            customer_name="Historic Customer",
            customer_phone="416-555-0123",
            customer_email="historic@example.com",
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            status=ServiceRequest.Status.COMPLETED,
            consent=True,
            final_price=Decimal("125.00"),
            completed_at=timezone.now() - timedelta(days=2),
        )
        self.invoice = Invoice.objects.create(
            number="RDL-INV-0001",
            request=self.historical_request,
            billing_name="Historic Customer",
            billing_email="historic@example.com",
            subtotal=Decimal("125.00"),
            total=Decimal("125.00"),
            status=Invoice.Status.PAID,
            issued_on=self.today - timedelta(days=3),
            paid_on=self.today - timedelta(days=2),
        )

    def test_historical_request_and_invoice_remain_readable_in_admin(self):
        self.client.force_authenticate(user=self.admin)
        detail = self.client.get(
            f"/api/v1/admin/requests/{self.historical_request.id}/"
        )
        self.assertEqual(detail.status_code, 200, detail.content)
        data = detail.json()
        self.assertEqual(data["reference"], "RDL-2025-LEGACY-0001")
        self.assertEqual(data["service"], "Flatbed Towing (Historic)")
        self.assertEqual(data["service_slug"], "historic-flatbed-towing")
        self.assertEqual(data["service_category"], "legacy")
        self.assertEqual(
            data["service_category_label"], "Legacy / uncategorized"
        )
        self.assertTrue(data["service_is_legacy"])
        self.assertEqual(data["invoices"][0]["number"], "RDL-INV-0001")
        self.assertEqual(data["invoices"][0]["total"], "125.00")

        filtered = self.client.get(
            "/api/v1/admin/requests/?service__slug=historic-flatbed-towing"
        )
        self.assertEqual(filtered.status_code, 200, filtered.content)
        self.assertEqual(filtered.json()["count"], 1)
        row = filtered.json()["results"][0]
        self.assertEqual(row["service_category"], "legacy")
        self.assertEqual(
            row["service_category_label"], "Legacy / uncategorized"
        )
        self.assertTrue(row["service_is_legacy"])

    def test_reseeding_preserves_historic_rows_and_financials(self):
        call_command("seed_content", verbosity=0)
        self.legacy_service.refresh_from_db()
        self.historical_request.refresh_from_db()
        self.invoice.refresh_from_db()
        self.assertTrue(self.legacy_service.is_legacy)
        self.assertFalse(self.legacy_service.is_active)
        self.assertEqual(self.legacy_service.title, "Flatbed Towing (Historic)")
        self.assertEqual(self.historical_request.service_id, self.legacy_service.id)
        self.assertEqual(self.historical_request.reference, "RDL-2025-LEGACY-0001")
        self.assertEqual(self.invoice.total, Decimal("125.00"))

    def test_legacy_revenue_is_grouped_separately_in_executive_dashboard(
        self,
    ):
        self.client.force_authenticate(user=self.admin)
        response = self.client.get(
            "/api/v1/admin/executive/dashboard/?preset=30d"
        )
        self.assertEqual(response.status_code, 200, response.content)
        data = response.json()
        legacy_rows = [
            row
            for row in data["financial"]["revenue_by_category"]
            if row["category"] == "legacy"
        ]
        self.assertEqual(len(legacy_rows), 1)
        self.assertEqual(legacy_rows[0]["category_label"], "Legacy / uncategorized")
        self.assertTrue(legacy_rows[0]["is_legacy"])
        self.assertEqual(legacy_rows[0]["revenue"], "125.00")
        service_rows = data["financial"]["revenue_by_service"]
        self.assertEqual(service_rows[0]["service"], "Flatbed Towing (Historic)")
        self.assertEqual(service_rows[0]["category"], "legacy")
        self.assertTrue(service_rows[0]["is_legacy"])

        legacy_filter = self.client.get(
            "/api/v1/admin/executive/dashboard/",
            {"preset": "30d", "service": "historic-flatbed-towing"},
        )
        self.assertEqual(legacy_filter.status_code, 200, legacy_filter.content)
        filtered_data = legacy_filter.json()
        self.assertEqual(
            filtered_data["overview"]["collected_revenue"]["current"],
            "125.00",
        )
        self.assertEqual(
            filtered_data["financial"]["revenue_by_category"][0]["category"],
            "legacy",
        )

        export = self.client.get(
            "/api/v1/admin/executive/report/export/?preset=30d"
        )
        self.assertEqual(export.status_code, 200, export.content)
        content = export.content.decode()
        self.assertIn("SAM Services Group executive report", content)
        self.assertIn("Revenue by category", content)
        self.assertIn("Legacy / uncategorized", content)
        self.assertIn("RDL-2025-LEGACY-0001", content)


class NotificationBrandingTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.service = Service.objects.get(slug="fuel-delivery")

    def setUp(self):
        mail.outbox.clear()
        self.request_obj = ServiceRequest.objects.create(
            service=self.service,
            vehicle_type="car",
            pickup_address="100 Queen Street West",
            pickup_city="Toronto",
            customer_name="Alex Morgan",
            customer_phone="416-555-0123",
            customer_email="alex.morgan@example.com",
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            consent=True,
            service_details={"fuel_type": "regular"},
        )

    def _assert_sam_signature(self, body):
        self.assertIn("SAM Services Group", body)
        self.assertIn("647-581-0088", body)
        self.assertIn("642 Sheppard Ave East, Toronto, ON M2K 1B9", body)
        for old in ("Roadline", "roadline", "555-0147", "555-0199"):
            self.assertNotIn(old, body)

    def test_request_received_email_uses_sam_identity_and_address(self):
        send_request_received_emails(self.request_obj.id)
        customer_messages = [
            message
            for message in mail.outbox
            if "alex.morgan@example.com" in message.to
        ]
        self.assertEqual(len(customer_messages), 1)
        body = customer_messages[0].body
        self.assertIn("Fuel Delivery", body)
        self.assertIn("Roadside Assistance", body)
        self._assert_sam_signature(body)

    def test_tracking_verification_email_uses_sam_identity_and_address(self):
        send_tracking_verification_email(self.request_obj.id, "123456")
        self.assertEqual(len(mail.outbox), 1)
        body = mail.outbox[0].body
        self.assertIn("123456", body)
        self._assert_sam_signature(body)
