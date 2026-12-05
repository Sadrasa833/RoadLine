import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import patch

from django.core.cache import cache
from django.db import close_old_connections, connection, transaction
from django.test import TransactionTestCase
from rest_framework.test import APIClient

from apps.common.exceptions import RequestWorkflowError
from apps.customers.models import Customer
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle, VehicleCategory
from apps.requests.models import RequestStatusHistory, ServiceRequest
from apps.requests.services import assign_driver_and_vehicle
from apps.requests.views import ServiceRequestCreateView
from apps.services.models import Service


@unittest.skipUnless(
    connection.vendor == "postgresql",
    "SELECT FOR UPDATE concurrency semantics require PostgreSQL.",
)
class AssignmentConcurrencyTests(TransactionTestCase):
    """PostgreSQL row-lock tests using independent thread connections."""

    def setUp(self):
        self.service = Service.objects.create(
            title="Concurrency Towing",
            slug="concurrency-towing",
            summary="Test service",
            description="Test service",
        )
        self.category = VehicleCategory.objects.create(
            name="Concurrency",
            slug="concurrency",
        )
        self.driver_one = Driver.objects.create(
            full_name="Driver One",
            phone="416-555-0201",
        )
        self.driver_two = Driver.objects.create(
            full_name="Driver Two",
            phone="416-555-0202",
        )
        self.vehicle_one = Vehicle.objects.create(
            category=self.category,
            name="Truck One",
            unit_number="CONC-001",
        )
        self.vehicle_two = Vehicle.objects.create(
            category=self.category,
            name="Truck Two",
            unit_number="CONC-002",
        )

    def make_request(self, email):
        return ServiceRequest.objects.create(
            service=self.service,
            vehicle_type="car",
            pickup_address="1 Concurrency Way",
            pickup_city="Toronto",
            destination_unknown=True,
            customer_name="Concurrency Customer",
            customer_phone="416-555-0299",
            customer_email=email,
            request_type=ServiceRequest.RequestType.IMMEDIATE,
            status=ServiceRequest.Status.CONFIRMED,
            consent=True,
        )

    def run_concurrently(self, assignments):
        barrier = threading.Barrier(len(assignments), timeout=5)

        def worker(request_id, driver_id, vehicle_id):
            close_old_connections()
            try:
                barrier.wait()
                with transaction.atomic():
                    with connection.cursor() as cursor:
                        cursor.execute("SET LOCAL lock_timeout = '5s'")
                        cursor.execute("SET LOCAL statement_timeout = '10s'")
                    request_obj = ServiceRequest.objects.get(pk=request_id)
                    driver = Driver.objects.get(pk=driver_id)
                    vehicle = Vehicle.objects.get(pk=vehicle_id)
                    assign_driver_and_vehicle(
                        request_obj,
                        driver=driver,
                        vehicle=vehicle,
                        note="Concurrency test",
                    )
                return {"ok": True}
            except Exception as exc:
                return {"ok": False, "error": str(exc)}
            finally:
                connection.close()
                close_old_connections()

        with ThreadPoolExecutor(max_workers=len(assignments)) as executor:
            futures = [
                executor.submit(worker, *assignment) for assignment in assignments
            ]
            return [future.result(timeout=20) for future in futures]

    def test_same_driver_conflicting_assignments(self):
        first = self.make_request("first-driver@example.com")
        second = self.make_request("second-driver@example.com")

        results = self.run_concurrently(
            [
                (first.pk, self.driver_one.pk, self.vehicle_one.pk),
                (second.pk, self.driver_one.pk, self.vehicle_two.pk),
            ]
        )

        self.assertEqual(sum(1 for result in results if result["ok"]), 1, results)
        self.driver_one.refresh_from_db()
        self.assertEqual(self.driver_one.availability, Driver.Availability.ON_JOB)
        active = ServiceRequest.objects.filter(
            assigned_driver=self.driver_one,
            status__in={
                ServiceRequest.Status.DRIVER_ASSIGNED,
                ServiceRequest.Status.EN_ROUTE,
                ServiceRequest.Status.IN_PROGRESS,
            },
        )
        self.assertEqual(active.count(), 1)
        loser = second if active.first().pk == first.pk else first
        loser.refresh_from_db()
        self.assertEqual(loser.status, ServiceRequest.Status.CONFIRMED)
        self.assertIsNone(loser.assigned_driver)
        self.assertFalse(
            RequestStatusHistory.objects.filter(request=loser).exists()
        )

    def test_same_vehicle_conflicting_assignments(self):
        first = self.make_request("first-vehicle@example.com")
        second = self.make_request("second-vehicle@example.com")

        results = self.run_concurrently(
            [
                (first.pk, self.driver_one.pk, self.vehicle_one.pk),
                (second.pk, self.driver_two.pk, self.vehicle_one.pk),
            ]
        )

        self.assertEqual(sum(1 for result in results if result["ok"]), 1, results)
        self.vehicle_one.refresh_from_db()
        self.assertEqual(
            self.vehicle_one.availability, Vehicle.Availability.ON_JOB
        )
        self.assertEqual(
            ServiceRequest.objects.filter(
                assigned_vehicle=self.vehicle_one,
                status__in={
                    ServiceRequest.Status.DRIVER_ASSIGNED,
                    ServiceRequest.Status.EN_ROUTE,
                    ServiceRequest.Status.IN_PROGRESS,
                },
            ).count(),
            1,
        )
        self.driver_one.refresh_from_db()
        self.driver_two.refresh_from_db()
        loser_driver = (
            self.driver_two
            if ServiceRequest.objects.filter(
                assigned_driver=self.driver_one,
                status=ServiceRequest.Status.DRIVER_ASSIGNED,
            ).exists()
            else self.driver_one
        )
        self.assertEqual(
            loser_driver.availability, Driver.Availability.AVAILABLE
        )

    def test_same_driver_and_vehicle_conflicting_assignments(self):
        first = self.make_request("both-first@example.com")
        second = self.make_request("both-second@example.com")

        results = self.run_concurrently(
            [
                (first.pk, self.driver_one.pk, self.vehicle_one.pk),
                (second.pk, self.driver_one.pk, self.vehicle_one.pk),
            ]
        )

        self.assertEqual(sum(1 for result in results if result["ok"]), 1, results)
        self.assertEqual(
            ServiceRequest.objects.filter(
                assigned_driver=self.driver_one,
                assigned_vehicle=self.vehicle_one,
                status=ServiceRequest.Status.DRIVER_ASSIGNED,
            ).count(),
            1,
        )
        self.driver_one.refresh_from_db()
        self.vehicle_one.refresh_from_db()
        self.assertEqual(self.driver_one.availability, Driver.Availability.ON_JOB)
        self.assertEqual(
            self.vehicle_one.availability, Vehicle.Availability.ON_JOB
        )

    def test_failed_assignment_rolls_back_completely(self):
        request_obj = self.make_request("rollback@example.com")
        self.vehicle_one.availability = Vehicle.Availability.MAINTENANCE
        self.vehicle_one.save(update_fields=["availability", "updated_at"])
        history_before = RequestStatusHistory.objects.count()

        with self.assertRaises(RequestWorkflowError):
            assign_driver_and_vehicle(
                request_obj,
                driver=self.driver_one,
                vehicle=self.vehicle_one,
                note="Must fail",
            )

        request_obj.refresh_from_db()
        self.driver_one.refresh_from_db()
        self.vehicle_one.refresh_from_db()
        self.assertEqual(request_obj.status, ServiceRequest.Status.CONFIRMED)
        self.assertIsNone(request_obj.assigned_driver)
        self.assertIsNone(request_obj.assigned_vehicle)
        self.assertEqual(
            self.driver_one.availability, Driver.Availability.AVAILABLE
        )
        self.assertEqual(
            self.vehicle_one.availability, Vehicle.Availability.MAINTENANCE
        )
        self.assertEqual(RequestStatusHistory.objects.count(), history_before)


@unittest.skipUnless(
    connection.vendor == "postgresql",
    "Concurrent customer identity semantics require PostgreSQL.",
)
class CustomerIdentityConcurrencyTests(TransactionTestCase):
    def setUp(self):
        cache.clear()
        self.service = Service.objects.create(
            title="Customer Identity Towing",
            slug="customer-identity-towing",
            summary="Test service",
            description="Test service",
        )

    def payload(self, client_request_id):
        return {
            "service_slug": self.service.slug,
            "vehicle_type": "car",
            "pickup_address": "1 Identity Way",
            "pickup_city": "Toronto",
            "destination_unknown": True,
            "customer_name": "Alex Morgan",
            "customer_phone": "+1 (416) 555-0198",
            "customer_email": "Alex.Morgan@Example.com",
            "request_type": "immediate",
            "consent": True,
            "client_request_id": client_request_id,
        }

    def run_concurrently(self, payloads):
        barrier = threading.Barrier(len(payloads), timeout=5)

        def worker(payload):
            close_old_connections()
            try:
                barrier.wait()
                client = APIClient()
                response = client.post(
                    "/api/v1/requests/", payload, format="json"
                )
                return {
                    "status": response.status_code,
                    "body": response.json(),
                }
            finally:
                connection.close()
                close_old_connections()

        with (
            patch(
                "apps.requests.services.send_request_received_emails.delay"
            ),
            patch.object(ServiceRequestCreateView, "throttle_classes", []),
            ThreadPoolExecutor(max_workers=len(payloads)) as executor,
        ):
            futures = [
                executor.submit(worker, payload) for payload in payloads
            ]
            return [future.result(timeout=30) for future in futures]

    def test_concurrent_requests_share_one_customer(self):
        payloads = [
            self.payload(f"11111111-1111-4111-8111-{index:012d}")
            for index in range(4)
        ]
        results = self.run_concurrently(payloads)

        self.assertEqual(
            sorted(result["status"] for result in results),
            [201, 201, 201, 201],
            results,
        )
        self.assertEqual(Customer.objects.count(), 1)
        self.assertEqual(ServiceRequest.objects.count(), 4)
        customer = Customer.objects.get()
        for request_obj in ServiceRequest.objects.all():
            self.assertEqual(request_obj.customer_id, customer.pk)
            self.assertEqual(
                request_obj.customer_email, "alex.morgan@example.com"
            )

    def test_concurrent_duplicate_client_token_creates_one_request(self):
        token = "22222222-2222-4222-8222-222222222222"
        results = self.run_concurrently([self.payload(token) for _ in range(4)])

        statuses = sorted(result["status"] for result in results)
        self.assertEqual(statuses[0], 200, results)
        self.assertEqual(statuses[-1], 201, results)
        self.assertLessEqual(statuses.count(200), 3)
        self.assertEqual(ServiceRequest.objects.count(), 1)
        self.assertEqual(Customer.objects.count(), 1)
        duplicate_flags = [
            result["body"].get("duplicate")
            for result in results
            if result["status"] == 200
        ]
        self.assertTrue(all(duplicate_flags), results)
