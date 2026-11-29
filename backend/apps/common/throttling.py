from rest_framework.throttling import SimpleRateThrottle


class ReferenceRateThrottle(SimpleRateThrottle):
    """Throttle by the tracking reference, independent of client IP."""

    def get_cache_key(self, request, view):
        reference = str(view.kwargs.get("reference") or "").strip().lower()
        if not reference:
            return None
        return self.cache_format % {
            "scope": self.scope,
            "ident": f"reference:{reference}",
        }


class TrackingOtpReferenceThrottle(ReferenceRateThrottle):
    scope = "tracking_otp_reference"


class TrackingVerifyReferenceThrottle(ReferenceRateThrottle):
    scope = "tracking_verify_reference"
