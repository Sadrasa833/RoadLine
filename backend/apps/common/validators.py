from pathlib import Path

from django.core.exceptions import ValidationError

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_IMAGE_BYTES = 8 * 1024 * 1024


def validate_image_upload(file):
    """Validate extension and size for public-facing raster images."""
    if not file:
        return
    suffix = Path(file.name).suffix.lower()
    if suffix not in ALLOWED_IMAGE_EXTENSIONS:
        raise ValidationError("Upload a JPG, PNG, or WebP image.")
    if file.size > MAX_IMAGE_BYTES:
        raise ValidationError("Images must be 8 MB or smaller.")
