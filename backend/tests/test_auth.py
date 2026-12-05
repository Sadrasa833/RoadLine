from datetime import timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import User
from apps.accounts.views import StaffLogoutView


class StaffLogoutTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = User.objects.create_user(
            email="logout@example.com",
            password="StrongTestPass!2026",
            role=User.Role.DISPATCHER,
            is_staff=True,
        )

    def setUp(self):
        cache.clear()
        self.client = APIClient()

    def test_logout_is_throttled(self):
        self.assertIn(ScopedRateThrottle, StaffLogoutView.throttle_classes)
        self.assertEqual(StaffLogoutView.throttle_scope, "logout")

    def test_missing_token_is_rejected(self):
        response = self.client.post("/api/v1/auth/logout/", {}, format="json")
        self.assertEqual(response.status_code, 400, response.content)

        non_string = self.client.post(
            "/api/v1/auth/logout/", {"refresh": ["not", "a", "token"]}, format="json"
        )
        self.assertEqual(non_string.status_code, 400, non_string.content)

    def test_invalid_token_is_rejected(self):
        response = self.client.post(
            "/api/v1/auth/logout/", {"refresh": "not-a-token"}, format="json"
        )
        self.assertEqual(response.status_code, 400, response.content)

    def test_expired_token_is_rejected(self):
        token = RefreshToken.for_user(self.user)
        token.set_exp(
            from_time=timezone.now() - timedelta(days=3),
            lifetime=timedelta(days=1),
        )
        response = self.client.post(
            "/api/v1/auth/logout/", {"refresh": str(token)}, format="json"
        )
        self.assertEqual(response.status_code, 400, response.content)

    def test_already_blacklisted_token_is_rejected(self):
        token = RefreshToken.for_user(self.user)
        first = self.client.post(
            "/api/v1/auth/logout/", {"refresh": str(token)}, format="json"
        )
        self.assertEqual(first.status_code, 204, first.content)

        second = self.client.post(
            "/api/v1/auth/logout/", {"refresh": str(token)}, format="json"
        )
        self.assertEqual(second.status_code, 400, second.content)

    def test_logout_blacklists_refresh_and_refresh_stops_working(self):
        token = RefreshToken.for_user(self.user)

        usable = self.client.post(
            "/api/v1/auth/refresh/", {"refresh": str(token)}, format="json"
        )
        self.assertEqual(usable.status_code, 200, usable.content)
        rotated_refresh = usable.json()["refresh"]

        logout = self.client.post(
            "/api/v1/auth/logout/", {"refresh": rotated_refresh}, format="json"
        )
        self.assertEqual(logout.status_code, 204, logout.content)

        blocked = self.client.post(
            "/api/v1/auth/refresh/", {"refresh": rotated_refresh}, format="json"
        )
        self.assertEqual(blocked.status_code, 401, blocked.content)

        original = self.client.post(
            "/api/v1/auth/refresh/", {"refresh": str(token)}, format="json"
        )
        self.assertEqual(original.status_code, 401, original.content)

    def test_unexpected_errors_are_not_treated_as_token_errors(self):
        with patch(
            "apps.accounts.views.RefreshToken",
            side_effect=RuntimeError("unexpected backend failure"),
        ):
            response = self.client.post(
                "/api/v1/auth/logout/",
                {"refresh": "appears-valid"},
                format="json",
            )
        self.assertEqual(response.status_code, 500, response.content)
        self.assertEqual(response.json()["error"]["code"], "SERVER_ERROR")
