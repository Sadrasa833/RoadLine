import hashlib
import hmac

from django.conf import settings
from rest_framework.throttling import SimpleRateThrottle


class ReferenceRateThrottle(SimpleRateThrottle):
    """Throttle by the tracking reference, independent of client IP.

    The reference is keyed-hashed before it becomes part of a cache key so
    shared cache stores do not contain customer-supplied identifiers.
    """

    def get_cache_key(self, request, view):
        reference = str(view.kwargs.get("reference") or "").strip().lower()
        if not reference:
            return None
        digest = hmac.new(
            settings.SECRET_KEY.encode(), reference.encode(), hashlib.sha256
        ).hexdigest()
        return self.cache_format % {
            "scope": self.scope,
            "ident": f"reference:{digest}",
        }


class TrackingOtpReferenceThrottle(ReferenceRateThrottle):
    scope = "tracking_otp_reference"


class TrackingVerifyReferenceThrottle(ReferenceRateThrottle):
    scope = "tracking_verify_reference"
