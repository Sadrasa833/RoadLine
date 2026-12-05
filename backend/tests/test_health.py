import time
from unittest.mock import patch

from django.test import TestCase, override_settings

from apps.common import health


class LivenessTests(TestCase):
    def test_liveness_does_not_report_dependencies(self):
        with patch(
            "apps.common.health._database_ok", side_effect=AssertionError
        ), patch("apps.common.health._cache_ok", side_effect=AssertionError):
            response = self.client.get("/api/v1/health/live/")

        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json(), {"status": "ok"})
        self.assertEqual(response["Cache-Control"], "no-store")


class ReadinessTests(TestCase):
    def test_readiness_ok_when_dependencies_are_healthy(self):
        response = self.client.get("/api/v1/health/ready/")

        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["checks"]["database"], "ok")
        self.assertEqual(body["checks"]["cache"], "ok")
        self.assertEqual(body["checks"]["worker"], "disabled")
        self.assertNotIn("postgres", str(body).lower())
        self.assertNotIn("redis", str(body).lower())

    def test_readiness_fails_when_database_is_unavailable(self):
        with patch("apps.common.health._database_ok", return_value=False):
            response = self.client.get("/api/v1/health/ready/")

        self.assertEqual(response.status_code, 503, response.content)
        self.assertEqual(response.json()["status"], "unavailable")
        self.assertEqual(response.json()["checks"]["database"], "unavailable")

    def test_readiness_fails_when_cache_is_unavailable(self):
        with patch("apps.common.health._cache_ok", return_value=False):
            response = self.client.get("/api/v1/health/ready/")

        self.assertEqual(response.status_code, 503, response.content)
        self.assertEqual(response.json()["checks"]["cache"], "unavailable")

    @override_settings(HEALTH_CHECK_CELERY=True)
    def test_readiness_requires_worker_when_enabled(self):
        with patch(
            "apps.common.health._celery_worker_ok", return_value=False
        ):
            response = self.client.get("/api/v1/health/ready/")
        self.assertEqual(response.status_code, 503, response.content)
        self.assertEqual(response.json()["checks"]["worker"], "unavailable")

        with patch("apps.common.health._celery_worker_ok", return_value=True):
            response = self.client.get("/api/v1/health/ready/")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["checks"]["worker"], "ok")

    def test_legacy_health_alias_remains_readiness(self):
        response = self.client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIn("checks", response.json())


class WorkerProbeBoundTests(TestCase):
    def test_worker_probe_is_wall_clock_bounded(self):
        def never_returns(**_kwargs):
            time.sleep(5)
            return []

        started = time.monotonic()
        with patch("config.celery.app.control.ping", side_effect=never_returns):
            healthy = health._celery_worker_ok(0.1)
        elapsed = time.monotonic() - started

        self.assertFalse(healthy)
        self.assertLess(elapsed, 2.0)
