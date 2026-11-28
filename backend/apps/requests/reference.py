import secrets

CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def _random_component(length=5):
    return "".join(secrets.choice(CROCKFORD_ALPHABET) for _ in range(length))


def generate_reference(prefix="RDL", year=None):
    from django.utils import timezone

    from apps.content.models import CompanySettings

    if year is None:
        year = timezone.localdate().year
    if not prefix:
        try:
            prefix = CompanySettings.get_solo().request_prefix or "RDL"
        except Exception:
            prefix = "RDL"
    return f"{prefix.upper()}-{year}-{_random_component()}-{_random_component()}"


def generate_unique_reference(model, prefix="RDL", year=None):
    for _ in range(10):
        reference = generate_reference(prefix=prefix, year=year)
        if not model.objects.filter(reference=reference).exists():
            return reference
    raise RuntimeError("Unable to allocate a unique request reference.")


def mask_email(email: str) -> str:
    if not email or "@" not in email:
        return ""
    name, domain = email.split("@", 1)
    visible = name[:2] if len(name) > 2 else name[:1]
    return f"{visible}{'*' * max(2, len(name) - len(visible))}@{domain}"


def mask_phone(phone: str) -> str:
    digits = "".join(char for char in phone if char.isdigit())
    if len(digits) < 4:
        return "****"
    return f"***-***-{digits[-4:]}"


def mask_name(name: str) -> str:
    parts = [part for part in (name or "").split() if part]
    if not parts:
        return "***"
    return " ".join(f"{part[0]}{'*' * max(2, len(part) - 1)}" for part in parts)


def normalize_phone(value: str) -> str:
    return "".join(character for character in (value or "") if character.isdigit())


def tracking_verification_matches(request_obj, verification: str) -> bool:
    """Accept the full/partial phone (4+ digits) or full email on the request."""
    value = (verification or "").strip()
    if not value:
        return False
    if "@" in value:
        return value.lower() == request_obj.customer_email.lower()
    digits = normalize_phone(value)
    phone_digits = normalize_phone(request_obj.customer_phone)
    if len(digits) < 4 or len(phone_digits) < 4:
        return False
    return phone_digits.endswith(digits)
