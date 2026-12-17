"""Secure public tracking verification.

Codes are generated with the ``secrets`` module, stored only as keyed hashes,
expire quickly, and allow a small number of failed attempts. The keyed hash is
bound to both the server secret and the request, so a leaked database row does
not permit offline guessing without the application secret.
"""
import hashlib
import hmac
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .models import ServiceRequest, TrackingVerification
from .reference import generate_tracking_code

GENERIC_CODE_MESSAGE = (
    "If a request matches that reference, we will send a verification code to "
    "the email address on file."
)
GENERIC_VERIFY_MESSAGE = "The verification code is invalid or has expired."


def _hash_code(request_obj, code: str) -> str:
    """Return a domain-separated keyed hash for a request verification code."""
    key = hashlib.sha256(
        f"sam_services_group.tracking.otp:{settings.SECRET_KEY}".encode()
    ).digest()
    message = f"{request_obj.pk}:{code}".encode()
    return hmac.new(key, message, hashlib.sha256).hexdigest()


def invalidate_tracking_code(verification):
    """Consume a verification record without treating it as successfully used."""
    if verification.consumed_at is not None:
        return
    verification.consumed_at = timezone.now()
    verification.save(update_fields=["consumed_at", "updated_at"])


def issue_tracking_code(request_obj, *, requested_ip=None):
    """Create a new hashed code, invalidating any previous unused codes."""
    now = timezone.now()
    ttl = timedelta(seconds=settings.TRACKING_OTP_TTL_SECONDS)
    code = generate_tracking_code()
    with transaction.atomic():
        ServiceRequest.objects.select_for_update().get(pk=request_obj.pk)
        TrackingVerification.objects.filter(
            request=request_obj, consumed_at__isnull=True
        ).update(consumed_at=now, updated_at=now)
        verification = TrackingVerification.objects.create(
            request=request_obj,
            code_hash=_hash_code(request_obj, code),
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
        if not hmac.compare_digest(
            verification.code_hash, _hash_code(request_obj, code)
        ):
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
