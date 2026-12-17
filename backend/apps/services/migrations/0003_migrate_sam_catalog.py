"""Introduce the SAM Services Group catalogue without losing history.

Forward:
- Create/update the exact 14 active SAM services from the central catalogue.
- Mark every other existing service as legacy, inactive, and categorised as
  ``legacy``. Rows are never deleted, so historical requests, invoices, and
  audit records remain readable with their original service titles.

Reverse:
- Deactivate the SAM catalogue rows (never delete them, because requests may
  reference them).
- Restore known pre-rebrand service rows to their original categories and
  active state. This migration deliberately does not remap any historical
  request to a different service.
"""
from django.db import migrations


LEGACY_SERVICE_CATEGORIES = {
    "light-duty-towing": "towing",
    "medium-duty-towing": "towing",
    "heavy-duty-towing": "towing",
    "roadside-assistance": "roadside",
    "accident-recovery": "recovery",
    "vehicle-recovery": "recovery",
    "flatbed-towing": "towing",
    "motorcycle-transportation": "transport",
    "rv-transportation": "transport",
    "equipment-transportation": "transport",
    "heavy-equipment-transportation": "transport",
    "container-transportation": "transport",
}


def _normalize_description(text):
    paragraphs = []
    for block in text.strip().split("\n\n"):
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if lines:
            paragraphs.append(" ".join(lines))
    return "\n\n".join(paragraphs)


def forwards(apps, schema_editor):
    Service = apps.get_model("services", "Service")
    from apps.services.catalog import (
        CATALOG_CONTENT,
        CATALOG_SLUG_SET,
        DEFAULT_PRICE_NOTE,
        SAM_SERVICE_CATALOG,
    )

    # Retire old/custom services without deleting history.
    Service.objects.exclude(slug__in=CATALOG_SLUG_SET).update(
        category="legacy",
        is_active=False,
        is_legacy=True,
        featured=False,
    )

    service_by_slug = {}
    for entry in SAM_SERVICE_CATALOG:
        content = CATALOG_CONTENT[entry["slug"]]
        service, _ = Service.objects.update_or_create(
            slug=entry["slug"],
            defaults={
                "title": entry["title"],
                "category": entry["category"],
                "summary": entry["summary"],
                "description": _normalize_description(content["description"]),
                "icon": entry["icon"],
                "hero_image_url": entry["hero_image_url"],
                "benefits": content["benefits"],
                "process_steps": content["process_steps"],
                "price_note": DEFAULT_PRICE_NOTE,
                "featured": entry["featured"],
                "is_active": True,
                "is_legacy": False,
                "sort_order": entry["sort_order"],
                "seo_title": f'{entry["title"]} | SAM Services Group',
                "seo_description": entry["summary"],
            },
        )
        service_by_slug[entry["slug"]] = service

    for entry in SAM_SERVICE_CATALOG:
        service = service_by_slug[entry["slug"]]
        service.related_services.set(
            [
                service_by_slug[slug]
                for slug in entry["related"]
                if slug in service_by_slug
            ]
        )


def backwards(apps, schema_editor):
    Service = apps.get_model("services", "Service")
    from apps.services.catalog import CATALOG_SLUG_SET

    Service.objects.filter(slug__in=CATALOG_SLUG_SET).update(
        category="legacy",
        is_active=False,
        is_legacy=True,
        featured=False,
    )
    for slug, category in LEGACY_SERVICE_CATEGORIES.items():
        Service.objects.filter(slug=slug).update(
            category=category,
            is_active=True,
            is_legacy=False,
        )


class Migration(migrations.Migration):
    dependencies = [
        ("services", "0002_service_is_legacy_alter_service_category"),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
