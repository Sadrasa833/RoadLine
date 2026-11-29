"""Secure public tracking verification.

Codes are generated with the ``secrets`` module, stored only as Django password
hashes, expire quickly, and allow a small number of failed attempts.
"""
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import transaction
from django.utils import timezone

from .models import TrackingVerification
from .reference import generate_tracking_code

GENERIC_CODE_MESSAGE = (
    "If a request matches that reference, a verification code has been sent to "
    "the email address on file."
)
GENERIC_VERIFY_MESSAGE = "The verification code is invalid or has expired."


def issue_tracking_code(request_obj, *, requested_ip=None):
    """Create a new hashed code, invalidating any previous unused codes."""
    now = timezone.now()
    ttl = timedelta(seconds=settings.TRACKING_OTP_TTL_SECONDS)
    code = generate_tracking_code()
    with transaction.atomic():
        TrackingVerification.objects.filter(
            request=request_obj, consumed_at__isnull=True
        ).update(consumed_at=now, updated_at=now)
        verification = TrackingVerification.objects.create(
            request=request_obj,
            code_hash=make_password(code),
            expires_at=now + ttl,
            requested_ip=requested_ip,
        )
        TrackingVerification.objects.filter(
            request=request_obj,
            created_at__lt=now - timedelta(days=1),
        ).delete()
    return verification, code


def verify_tracking_code(request_obj, code):
    """Consume a valid code. Returns False for any invalid or expired state."""
    now = timezone.now()
    max_attempts = settings.TRACKING_OTP_MAX_ATTEMPTS
    with transaction.atomic():
        verification = (
            TrackingVerification.objects.select_for_update()
            .filter(request=request_obj, consumed_at__isnull=True)
            .order_by("-created_at")
            .first()
        )
        if verification is None:
            return False
        if verification.expires_at <= now or verification.attempts >= max_attempts:
            verification.consumed_at = now
            verification.save(update_fields=["consumed_at", "updated_at"])
            return False
        if not check_password(code, verification.code_hash):
            verification.attempts += 1
            if verification.attempts >= max_attempts:
                verification.consumed_at = now
            verification.save(
                update_fields=["attempts", "consumed_at", "updated_at"]
            )
            return False
        verification.consumed_at = now
        verification.save(update_fields=["consumed_at", "updated_at"])
        return True
