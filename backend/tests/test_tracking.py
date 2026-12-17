import logging
import re
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient, APIRequestFactory

from apps.common.throttling import TrackingOtpReferenceThrottle
from apps.requests.models import ServiceRequest, TrackingVerification
from apps.requests.tracking import GENERIC_CODE_MESSAGE, GENERIC_VERIFY_MESSAGE
from apps.services.models import Service


def extract_code(message):
    for line in message.body.splitlines():
        if re.fullmatch(r"\d{6}", line.strip()):
            return line.strip()
    raise AssertionError("Verification code not found in email body.")


class TrackingOtpTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_content", verbosity=0)
        cls.service = Service.objects.get(slug="fuel-delivery")

    def setUp(self):
        cache.clear()
        mail.outbox.clear()
        self.client = APIClient()

    def make_request(self, **overrides):
        values = {
            "service": self.service,
            "vehicle_type": "car",
            "pickup_address": "123 Private Street",
            "pickup_city": "Toronto",
            "destination_unknown": True,
            "customer_name": "Alex Morgan",
            "customer_phone": "416-555-0123",
            "customer_email": "alex.morgan@example.com",
            "customer_notes": "Private customer note",
            "internal_notes": "Private dispatch note",
            "service_details": {"fuel_type": "regular"},
            "request_type": ServiceRequest.RequestType.IMMEDIATE,
            "consent": True,
        }
        values.update(overrides)
        return ServiceRequest.objects.create(**values)

    def request_code(self, reference, **extra):
        return self.client.post(
            f"/api/v1/requests/{reference}/verification/", {}, format="json", **extra
        )

    def verify_code(self, reference, code, **extra):
        return self.client.post(
            f"/api/v1/requests/{reference}/verify/",
            {"code": code},
            format="json",
            **extra,
        )

    def test_request_code_is_generic_and_stored_hashed(self):
        request_obj = self.make_request()
        response = self.request_code(request_obj.reference)

        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json(), {"message": GENERIC_CODE_MESSAGE})
        self.assertEqual(len(mail.outbox), 1)
        code = extract_code(mail.outbox[0])
        self.assertNotIn(code, response.content.decode())
        verification = TrackingVerification.objects.get(request=request_obj)
        self.assertRegex(verification.code_hash, r"^[0-9a-f]{64}$")
        self.assertNotEqual(verification.code_hash, code)
        self.assertNotIn(code, verification.code_hash)
        self.assertGreater(verification.expires_at, timezone.now())
        self.assertIsNone(verification.consumed_at)

    def test_unknown_reference_returns_identical_generic_response(self):
        request_obj = self.make_request()
        known = self.request_code(request_obj.reference)
        mail.outbox.clear()
        unknown = self.request_code("SAM-2026-AAAAA-BBBBB")

        self.assertEqual(known.status_code, 202)
        self.assertEqual(unknown.status_code, 202)
        self.assertEqual(known.json(), unknown.json())
        self.assertEqual(len(mail.outbox), 0)
        self.assertEqual(TrackingVerification.objects.count(), 1)

    def test_correct_code_returns_masked_tracking_only(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        code = extract_code(mail.outbox[0])

        response = self.verify_code(request_obj.reference, code)

        self.assertEqual(response.status_code, 200, response.content)
        body = response.json()
        self.assertEqual(body["reference"], request_obj.reference)
        self.assertEqual(body["customer_name"], "A*** M*****")
        self.assertIn("*", body["customer_email"])
        self.assertIn("*", body["customer_phone"])
        self.assertNotIn("customer_notes", body)
        self.assertNotIn("internal_notes", body)
        self.assertNotIn("pickup_address", body)
        self.assertNotIn("estimated_price", body)
        self.assertNotIn("final_price", body)
        serialized = response.content.decode()
        self.assertNotIn(request_obj.customer_email, serialized)
        self.assertNotIn(request_obj.customer_phone, serialized)
        self.assertNotIn(request_obj.customer_name, serialized)
        self.assertNotIn(request_obj.pickup_address, serialized)
        self.assertNotIn(request_obj.customer_notes, serialized)

    def test_incorrect_code_is_rejected_and_counted(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        code = extract_code(mail.outbox[0])
        wrong = "000001" if code != "000001" else "000002"

        response = self.verify_code(request_obj.reference, wrong)

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json()["error"]["message"], GENERIC_VERIFY_MESSAGE
        )
        verification = TrackingVerification.objects.get(request=request_obj)
        self.assertEqual(verification.attempts, 1)
        self.assertIsNone(verification.consumed_at)

    def test_expired_code_is_rejected(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        code = extract_code(mail.outbox[0])
        TrackingVerification.objects.filter(request=request_obj).update(
            expires_at=timezone.now() - timedelta(seconds=1)
        )

        response = self.verify_code(request_obj.reference, code)

        self.assertEqual(response.status_code, 400)
        self.assertIsNotNone(
            TrackingVerification.objects.get(request=request_obj).consumed_at
        )

    def test_code_cannot_be_reused(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        code = extract_code(mail.outbox[0])
        self.assertEqual(
            self.verify_code(request_obj.reference, code).status_code, 200
        )

        replay = self.verify_code(request_obj.reference, code)

        self.assertEqual(replay.status_code, 400)

    def test_resend_invalidates_previous_code(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        first_code = extract_code(mail.outbox[0])
        self.request_code(request_obj.reference)
        second_code = extract_code(mail.outbox[1])
        self.assertNotEqual(first_code, second_code)

        first = self.verify_code(request_obj.reference, first_code)
        second = self.verify_code(request_obj.reference, second_code)

        self.assertEqual(first.status_code, 400)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(
            TrackingVerification.objects.filter(
                request=request_obj, consumed_at__isnull=True
            ).count(),
            0,
        )

    @override_settings(TRACKING_OTP_MAX_ATTEMPTS=3)
    def test_maximum_failed_attempts_consumes_code(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        code = extract_code(mail.outbox[0])
        wrong = "000001" if code != "000001" else "000002"

        for _ in range(3):
            response = self.verify_code(request_obj.reference, wrong)
            self.assertEqual(response.status_code, 400)

        verification = TrackingVerification.objects.get(request=request_obj)
        self.assertEqual(verification.attempts, 3)
        self.assertIsNotNone(verification.consumed_at)
        self.assertEqual(
            self.verify_code(request_obj.reference, code).status_code, 400
        )

    def test_missing_and_malformed_codes_are_rejected(self):
        request_obj = self.make_request()
        missing = self.client.post(
            f"/api/v1/requests/{request_obj.reference}/verify/", {}, format="json"
        )
        short = self.verify_code(request_obj.reference, "12345")
        letters = self.verify_code(request_obj.reference, "abcdef")

        self.assertEqual(missing.status_code, 400)
        self.assertEqual(short.status_code, 400)
        self.assertEqual(letters.status_code, 400)
        self.assertEqual(missing.json()["error"]["code"], "VALIDATION_ERROR")

    def test_tracking_cannot_be_read_without_verification(self):
        request_obj = self.make_request()
        old_get = self.client.get(f"/api/v1/requests/{request_obj.reference}/")
        wrong = self.verify_code(request_obj.reference, "000000")

        self.assertEqual(old_get.status_code, 404)
        self.assertEqual(wrong.status_code, 400)
        self.assertNotIn("customer_email", wrong.json())

    def test_code_is_bound_to_its_request(self):
        first = self.make_request()
        second = self.make_request(
            customer_email="other@example.com",
            customer_phone="416-555-0199",
            customer_name="Other Customer",
        )
        self.request_code(first.reference)
        code = extract_code(mail.outbox[0])

        cross = self.verify_code(second.reference, code)
        correct = self.verify_code(first.reference, code)

        self.assertEqual(cross.status_code, 400)
        self.assertEqual(correct.status_code, 200)
        self.assertNotIn("Other Customer", cross.content.decode())

    def test_verify_unknown_reference_is_generic(self):
        response = self.verify_code("SAM-2026-AAAAA-BBBBB", "000000")

        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.json()["error"]["message"], GENERIC_VERIFY_MESSAGE
        )

    def test_otp_request_rate_limit_by_ip(self):
        for index in range(5):
            response = self.request_code(f"SAM-2026-AAAA{index}-BBBBB")
            self.assertEqual(response.status_code, 202)
        blocked = self.request_code("SAM-2026-AAAA9-BBBBB")

        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["error"]["code"], "RATE_LIMITED")

    def test_otp_request_rate_limit_by_reference_across_ips(self):
        request_obj = self.make_request()
        for index in range(5):
            response = self.request_code(
                request_obj.reference, REMOTE_ADDR=f"203.0.113.{index + 10}"
            )
            self.assertEqual(response.status_code, 202)
        blocked = self.request_code(
            request_obj.reference, REMOTE_ADDR="203.0.113.99"
        )

        self.assertEqual(blocked.status_code, 429)

    def test_verify_rate_limit(self):
        reference = "SAM-2026-AAAAA-BBBBB"
        for _ in range(20):
            response = self.verify_code(reference, "000000")
            self.assertEqual(response.status_code, 400)
        blocked = self.verify_code(reference, "000000")

        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["error"]["code"], "RATE_LIMITED")

    def test_verify_rate_limit_by_ip_across_different_references(self):
        for index in range(20):
            response = self.verify_code(
                f"SAM-2026-AAAA{index}-BBBBB", "000000"
            )
            self.assertEqual(response.status_code, 400)
        blocked = self.verify_code("SAM-2026-AAAA9-BBBBB", "000000")

        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["error"]["code"], "RATE_LIMITED")

    def test_verify_reference_rate_limit_across_ips(self):
        reference = "SAM-2026-AAAAA-BBBBB"
        for index in range(20):
            response = self.verify_code(
                reference, "000000", REMOTE_ADDR=f"198.51.100.{index + 10}"
            )
            self.assertEqual(response.status_code, 400)
        blocked = self.verify_code(
            reference, "000000", REMOTE_ADDR="198.51.100.99"
        )

        self.assertEqual(blocked.status_code, 429)
        self.assertEqual(blocked.json()["error"]["code"], "RATE_LIMITED")

    def test_malformed_code_does_not_consume_valid_code(self):
        request_obj = self.make_request()
        self.request_code(request_obj.reference)
        code = extract_code(mail.outbox[0])

        malformed = self.verify_code(request_obj.reference, "12345")
        valid = self.verify_code(request_obj.reference, code)

        self.assertEqual(malformed.status_code, 400)
        self.assertEqual(valid.status_code, 200)
        self.assertEqual(
            TrackingVerification.objects.filter(
                request=request_obj, consumed_at__isnull=True
            ).count(),
            0,
        )

    @patch(
        "apps.requests.tracking.generate_tracking_code", return_value="987654"
    )
    @patch("apps.notifications.tasks.send_tracking_verification_email.delay")
    def test_email_queue_failure_is_generic_and_invalidates_code(
        self, delay, _generate
    ):
        delay.side_effect = ConnectionError("broker unavailable")
        messages = []

        class CaptureHandler(logging.Handler):
            def emit(self, record):
                messages.append(record.getMessage())

        handler = CaptureHandler()
        root = logging.getLogger()
        root.addHandler(handler)
        try:
            request_obj = self.make_request()
            response = self.request_code(request_obj.reference)
        finally:
            root.removeHandler(handler)

        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json(), {"message": GENERIC_CODE_MESSAGE})
        self.assertNotIn("broker", response.content.decode())
        self.assertFalse(any("987654" in message for message in messages))
        verification = TrackingVerification.objects.get(request=request_obj)
        self.assertIsNotNone(verification.consumed_at)

    @patch(
        "apps.requests.tracking.generate_tracking_code", return_value="123456"
    )
    @patch("apps.notifications.tasks.send_mail")
    def test_email_delivery_failure_is_not_reported_as_sent(
        self, send_mail_mock, _generate
    ):
        send_mail_mock.side_effect = OSError("smtp unavailable")
        request_obj = self.make_request()
        messages = []

        class CaptureHandler(logging.Handler):
            def emit(self, record):
                messages.append(record.getMessage())

        handler = CaptureHandler()
        root = logging.getLogger()
        root.addHandler(handler)
        try:
            response = self.request_code(request_obj.reference)
        finally:
            root.removeHandler(handler)

        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json(), {"message": GENERIC_CODE_MESSAGE})
        self.assertNotIn("smtp", response.content.decode())
        self.assertNotIn("123456", response.content.decode())
        self.assertFalse(any("123456" in message for message in messages))
        verification = TrackingVerification.objects.get(request=request_obj)
        self.assertIsNotNone(verification.consumed_at)

    @patch(
        "apps.requests.tracking.generate_tracking_code", return_value="123456"
    )
    def test_code_hash_is_bound_to_the_request(self, _generate):
        first = self.make_request()
        second = self.make_request(
            customer_email="second@example.com",
            customer_phone="416-555-0190",
            customer_name="Second Customer",
        )
        self.request_code(first.reference)
        self.request_code(second.reference)

        first_hash = TrackingVerification.objects.get(request=first).code_hash
        second_hash = TrackingVerification.objects.get(request=second).code_hash
        self.assertNotEqual(first_hash, second_hash)
        self.assertNotIn("123456", first_hash)

    def test_reference_throttle_cache_key_hides_the_reference(self):
        reference = "SAM-2026-PRIVATE-REF"
        throttle = TrackingOtpReferenceThrottle()
        request = APIRequestFactory().post("/api/v1/requests/x/verification/")
        view = SimpleNamespace(kwargs={"reference": reference})

        key = throttle.get_cache_key(request, view)

        self.assertTrue(key)
        self.assertNotIn("private", key.lower())
        self.assertNotIn(reference.lower(), key.lower())
        self.assertIn("reference:", key)
        messages = []

        class CaptureHandler(logging.Handler):
            def emit(self, record):
                messages.append(record.getMessage())

        handler = CaptureHandler()
        root = logging.getLogger()
        root.addHandler(handler)
        try:
            request_obj = self.make_request()
            self.request_code(request_obj.reference)
        finally:
            root.removeHandler(handler)

        code = extract_code(mail.outbox[0])
        self.assertFalse(any(code in message for message in messages))
