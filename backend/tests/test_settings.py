import os
import subprocess
import sys
from pathlib import Path

from django.conf import settings
from django.test import SimpleTestCase

BACKEND_DIR = Path(__file__).resolve().parent.parent


class RuntimeSecuritySettingsTests(SimpleTestCase):
    def test_global_api_permission_is_authenticated(self):
        self.assertEqual(
            settings.REST_FRAMEWORK["DEFAULT_PERMISSION_CLASSES"],
            ("rest_framework.permissions.IsAuthenticated",),
        )

    def test_tracking_otp_settings_are_defined(self):
        self.assertGreaterEqual(settings.TRACKING_OTP_TTL_SECONDS, 300)
        self.assertLessEqual(settings.TRACKING_OTP_TTL_SECONDS, 1800)
        self.assertGreaterEqual(settings.TRACKING_OTP_MAX_ATTEMPTS, 3)
        self.assertLessEqual(settings.TRACKING_OTP_MAX_ATTEMPTS, 10)

    def test_every_configured_throttle_scope_has_a_valid_rate(self):
        rates = settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
        for scope in (
            "anon",
            "user",
            "request_create",
            "contact_create",
            "tracking_otp_request",
            "tracking_otp_reference",
            "tracking_verify",
            "tracking_verify_reference",
            "login",
            "refresh",
            "logout",
        ):
            self.assertIn(scope, rates)
            self.assertRegex(rates[scope], r"^\d+/[a-z]+$")

    def test_eager_celery_tasks_propagate_failures(self):
        self.assertTrue(settings.CELERY_TASK_ALWAYS_EAGER)
        self.assertTrue(settings.CELERY_TASK_EAGER_PROPAGATES)


class ProductionSettingsValidationTests(SimpleTestCase):
    def base_env(self):
        env = os.environ.copy()
        env.update(
            {
                "PYTHONPATH": str(BACKEND_DIR),
                "DJANGO_ENV": "production",
                "DJANGO_DEBUG": "False",
                "DJANGO_SECRET_KEY": (
                    "prod-9f4c72a1d8e6b3f0a2c5e7d1b4f6a8c0e2d4f6a8b0c2e4d6"
                    "f8a0b2c4d6e8"
                ),
                "DJANGO_ALLOWED_HOSTS": "samservices.example.com,backend",
                "FRONTEND_URL": "https://samservices.example.com",
                "CSRF_TRUSTED_ORIGINS": "https://samservices.example.com",
                "CORS_ALLOWED_ORIGINS": "https://samservices.example.com",
                "SECURE_SSL_REDIRECT": "True",
                "DJANGO_SECURE_COOKIES": "True",
                "SECURE_HSTS_SECONDS": "31536000",
                "REDIS_URL": "redis://redis:6379/0",
                "DJANGO_EMAIL_BACKEND": "django.core.mail.backends.smtp.EmailBackend",
                "EMAIL_HOST": "smtp.example.com",
                "DB_ENGINE": "postgresql",
                "POSTGRES_PASSWORD": "a-strong-db-pass-9f4c72",
            }
        )
        return env

    def load_settings(self, env):
        return subprocess.run(
            [sys.executable, "-c", "import config.settings"],
            cwd=BACKEND_DIR,
            env=env,
            capture_output=True,
            text=True,
            timeout=30,
        )

    def test_valid_production_configuration_imports(self):
        result = self.load_settings(self.base_env())
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_production_rejects_debug_true(self):
        env = self.base_env()
        env["DJANGO_DEBUG"] = "True"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_DEBUG must be False", result.stderr)

    def test_production_rejects_weak_or_missing_secret_key(self):
        env = self.base_env()
        env["DJANGO_SECRET_KEY"] = ""
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY", result.stderr)

        env["DJANGO_SECRET_KEY"] = "short-secret"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("at least 50 characters", result.stderr)

        env["DJANGO_SECRET_KEY"] = (
            "replace-with-a-unique-random-value-of-at-least-50-characters"
        )
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_SECRET_KEY", result.stderr)

    def test_production_rejects_localhost_allowed_hosts(self):
        env = self.base_env()
        env["DJANGO_ALLOWED_HOSTS"] = "localhost,127.0.0.1"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_ALLOWED_HOSTS", result.stderr)

        env["DJANGO_ALLOWED_HOSTS"] = "backend"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("DJANGO_ALLOWED_HOSTS", result.stderr)

    def test_production_rejects_http_frontend_and_csrf_origins(self):
        env = self.base_env()
        env["FRONTEND_URL"] = "http://samservices.example.com"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("FRONTEND_URL", result.stderr)

        env = self.base_env()
        env["CSRF_TRUSTED_ORIGINS"] = "http://samservices.example.com"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("CSRF_TRUSTED_ORIGINS", result.stderr)

    def test_production_requires_secure_cookies_and_https_redirect(self):
        env = self.base_env()
        env["DJANGO_SECURE_COOKIES"] = "False"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SESSION_COOKIE_SECURE", result.stderr)

        env = self.base_env()
        env["SECURE_SSL_REDIRECT"] = "False"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SECURE_SSL_REDIRECT", result.stderr)

    def test_production_requires_redis_for_shared_throttling(self):
        env = self.base_env()
        env["REDIS_URL"] = ""
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("REDIS_URL", result.stderr)

    def test_production_rejects_console_email_backend(self):
        env = self.base_env()
        env["DJANGO_EMAIL_BACKEND"] = (
            "django.core.mail.backends.console.EmailBackend"
        )
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("email backend", result.stderr.lower())

    def test_production_requires_strong_database_password(self):
        env = self.base_env()
        env["POSTGRES_PASSWORD"] = "postgres"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("POSTGRES_PASSWORD", result.stderr)

        env["POSTGRES_PASSWORD"] = (
            "replace-with-a-strong-unique-database-password"
        )
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("POSTGRES_PASSWORD", result.stderr)

    def test_production_rejects_disabled_hsts(self):
        env = self.base_env()
        env["SECURE_HSTS_SECONDS"] = "0"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("SECURE_HSTS_SECONDS", result.stderr)

    def test_production_rejects_invalid_tracking_otp_settings(self):
        env = self.base_env()
        env["TRACKING_OTP_TTL_SECONDS"] = "60"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("TRACKING_OTP_TTL_SECONDS", result.stderr)

        env = self.base_env()
        env["TRACKING_OTP_MAX_ATTEMPTS"] = "100"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("TRACKING_OTP_MAX_ATTEMPTS", result.stderr)

    def test_production_rejects_invalid_throttle_rate(self):
        env = self.base_env()
        env["TRACKING_OTP_REQUEST_RATE"] = "five per hour"
        result = self.load_settings(env)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("TRACKING_OTP_REQUEST_RATE", result.stderr)
