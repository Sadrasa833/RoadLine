from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import User


class ApiPermissionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.dispatcher = User.objects.create_user(
            email="dispatcher@example.com",
            password="StrongTestPass!2026",
            role=User.Role.DISPATCHER,
            is_staff=True,
        )
        cls.admin = User.objects.create_user(
            email="admin@example.com",
            password="StrongTestPass!2026",
            role=User.Role.ADMIN,
            is_staff=True,
            is_superuser=True,
        )
        cls.editor = User.objects.create_user(
            email="editor@example.com",
            password="StrongTestPass!2026",
            role=User.Role.EDITOR,
            is_staff=True,
        )
        cls.non_staff = User.objects.create_user(
            email="customer@example.com",
            password="StrongTestPass!2026",
            role=User.Role.DISPATCHER,
            is_staff=False,
        )
        cls.inactive_staff = User.objects.create_user(
            email="inactive@example.com",
            password="StrongTestPass!2026",
            role=User.Role.DISPATCHER,
            is_staff=True,
            is_active=False,
        )

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_public_catalogue_and_health_remain_public(self):
        for path in (
            "/api/v1/site/",
            "/api/v1/services/",
            "/api/v1/fleet/",
            "/api/v1/service-areas/",
            "/api/v1/faqs/",
            "/api/v1/testimonials/",
            "/api/v1/health/",
        ):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 200, (path, response.content))

    def test_anonymous_admin_endpoints_are_denied(self):
        for path in (
            "/api/v1/admin/dashboard/",
            "/api/v1/admin/requests/",
            "/api/v1/admin/customers/",
            "/api/v1/admin/drivers/",
            "/api/v1/admin/vehicles/",
            "/api/v1/admin/notifications/",
        ):
            response = self.client.get(path)
            self.assertIn(response.status_code, (401, 403), path)

    def test_non_staff_authenticated_user_is_denied(self):
        self.client.force_authenticate(user=self.non_staff)
        for path in (
            "/api/v1/admin/dashboard/",
            "/api/v1/admin/requests/",
            "/api/v1/admin/customers/",
        ):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 403, path)

    def test_editor_cannot_access_operations_api(self):
        self.client.force_authenticate(user=self.editor)
        response = self.client.get("/api/v1/admin/dashboard/")
        self.assertEqual(response.status_code, 403)
        customer = self.client.get("/api/v1/admin/customers/")
        self.assertEqual(customer.status_code, 403)

    def test_editor_and_non_staff_cannot_mutate_operations_records(self):
        mutation = {
            "to_status": "cancelled",
            "cancellation_reason": "Should not be allowed",
        }
        path = (
            "/api/v1/admin/requests/00000000-0000-0000-0000-000000000001/"
            "transition/"
        )
        for user in (self.editor, self.non_staff):
            self.client.force_authenticate(user=user)
            response = self.client.post(path, mutation, format="json")
            self.assertEqual(response.status_code, 403, user.email)

    def test_anonymous_cannot_mutate_operations_records(self):
        self.client.force_authenticate(user=None)
        response = self.client.post(
            "/api/v1/admin/requests/00000000-0000-0000-0000-000000000001/"
            "transition/",
            {"to_status": "cancelled"},
            format="json",
        )
        self.assertIn(response.status_code, (401, 403))

    def test_inactive_staff_account_is_denied(self):
        self.client.force_authenticate(user=self.inactive_staff)
        dashboard = self.client.get("/api/v1/admin/dashboard/")
        customers = self.client.get("/api/v1/admin/customers/")
        self.assertEqual(dashboard.status_code, 403)
        self.assertEqual(customers.status_code, 403)

    def test_dispatcher_can_access_operations_api(self):
        self.client.force_authenticate(user=self.dispatcher)
        dashboard = self.client.get("/api/v1/admin/dashboard/")
        requests = self.client.get("/api/v1/admin/requests/")
        self.assertEqual(dashboard.status_code, 200)
        self.assertEqual(requests.status_code, 200)

    def test_admin_can_access_operations_api(self):
        self.client.force_authenticate(user=self.admin)
        dashboard = self.client.get("/api/v1/admin/dashboard/")
        customers = self.client.get("/api/v1/admin/customers/")
        self.assertEqual(dashboard.status_code, 200)
        self.assertEqual(customers.status_code, 200)

    def test_public_tracking_endpoints_are_intentionally_public(self):
        reference = "RDL-2026-AAAAA-BBBBB"
        otp_request = self.client.post(
            f"/api/v1/requests/{reference}/verification/", {}, format="json"
        )
        verification = self.client.post(
            f"/api/v1/requests/{reference}/verify/",
            {"code": "000000"},
            format="json",
        )
        self.assertEqual(otp_request.status_code, 202)
        self.assertEqual(verification.status_code, 400)

    def test_anonymous_cannot_read_operations_detail_or_mutate_customers(self):
        self.client.force_authenticate(user=None)
        detail = self.client.get(
            "/api/v1/admin/requests/00000000-0000-0000-0000-000000000001/"
        )
        customer_create = self.client.post(
            "/api/v1/admin/customers/",
            {"name": "Unauthorized", "email": "unauthorized@example.com"},
            format="json",
        )
        self.assertIn(detail.status_code, (401, 403, 404))
        self.assertIn(customer_create.status_code, (401, 403))

    def test_staff_me_requires_authentication(self):
        anonymous = self.client.get("/api/v1/auth/me/")
        self.assertIn(anonymous.status_code, (401, 403))
        self.client.force_authenticate(user=self.dispatcher)
        authenticated = self.client.get("/api/v1/auth/me/")
        self.assertEqual(authenticated.status_code, 200)
        self.assertEqual(authenticated.json()["email"], self.dispatcher.email)

    def test_refresh_endpoint_does_not_require_an_access_token(self):
        login = self.client.post(
            "/api/v1/auth/login/",
            {"email": "dispatcher@example.com", "password": "StrongTestPass!2026"},
            format="json",
        )
        self.assertEqual(login.status_code, 200, login.content)
        refresh = login.json()["refresh"]
        self.client.credentials()
        response = self.client.post(
            "/api/v1/auth/refresh/", {"refresh": refresh}, format="json"
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIn("access", response.json())

    def test_non_staff_account_cannot_obtain_staff_token(self):
        response = self.client.post(
            "/api/v1/auth/login/",
            {"email": "customer@example.com", "password": "StrongTestPass!2026"},
            format="json",
        )
        self.assertIn(response.status_code, (400, 401), response.content)
