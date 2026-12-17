"""Move the singleton company settings from old demo data to SAM facts.

Only supplied, verified facts are written (name, phone, address). Unknown
values such as email and business hours are cleared when they match the old
demonstration values and are never invented. Existing custom values for
unverified optional fields are left alone.
"""
from django.db import migrations


OLD_COMPANY_NAME = "Roadline Towing & Transport"
OLD_COMPANY_NAME_SAMPLE = "Roadline Towing & Transport (Sample)"
OLD_EMAIL = "dispatch@roadline.example"
OLD_PHONE = "(416) 555-0147"
OLD_EMERGENCY_PHONE = "1-800-555-0199"
OLD_TAGLINE = "Capable equipment. Careful operators. Clear communication."
OLD_HERO_EYEBROW = "24/7 dispatch intake - Ontario, Canada"
OLD_HERO_TITLE = "When the road stops,"
OLD_HERO_HIGHLIGHT = "we keep you moving."
OLD_REQUEST_PREFIX = "RDL"

NEW_COMPANY_NAME = "SAM Services Group"
NEW_PHONE = "647-581-0088"
NEW_STREET = "642 Sheppard Ave East"
NEW_CITY = "Toronto"
NEW_REGION = "Ontario"
NEW_POSTAL = "M2K 1B9"


def forwards(apps, schema_editor):
    CompanySettings = apps.get_model("content", "CompanySettings")
    settings_obj = CompanySettings.objects.first()
    if settings_obj is None:
        return

    updates = {}
    if settings_obj.company_name in {
        OLD_COMPANY_NAME,
        OLD_COMPANY_NAME_SAMPLE,
        OLD_COMPANY_NAME + " (demonstration)",
        "",
        NEW_COMPANY_NAME,
    }:
        updates["company_name"] = NEW_COMPANY_NAME
    if settings_obj.legal_name in {
        OLD_COMPANY_NAME,
        OLD_COMPANY_NAME_SAMPLE,
        OLD_COMPANY_NAME + " (demonstration)",
        "",
    }:
        updates["legal_name"] = NEW_COMPANY_NAME
    if settings_obj.tagline in {OLD_TAGLINE, ""}:
        updates["tagline"] = "Roadside assistance, towing, and transportation."
    description = settings_obj.description or ""
    if not description or "demonstration" in description.lower() or "roadline" in description.lower():
        updates["description"] = (
            "SAM Services Group provides roadside assistance, towing, and "
            "transportation services. Submit a request online and a dispatcher "
            "will follow up to confirm availability, details, and pricing."
        )
    if (
        not (settings_obj.hero_subtitle or "")
        or "Light-duty towing" in (settings_obj.hero_subtitle or "")
        or "roadline" in (settings_obj.hero_subtitle or "").lower()
    ):
        updates["hero_subtitle"] = (
            "Tell us what you need and where you are. A dispatcher reviews every "
            "request before confirming availability, timing, and pricing."
        )
    if settings_obj.hero_eyebrow in {OLD_HERO_EYEBROW, ""}:
        updates["hero_eyebrow"] = f"{NEW_CITY}, {NEW_REGION}"
    if settings_obj.hero_title in {OLD_HERO_TITLE, ""}:
        updates["hero_title"] = "Roadside help. Towing."
    if settings_obj.hero_highlight in {OLD_HERO_HIGHLIGHT, ""}:
        updates["hero_highlight"] = "Transportation."
    if settings_obj.primary_phone in {OLD_PHONE, "", NEW_PHONE}:
        updates["primary_phone"] = NEW_PHONE
    if settings_obj.emergency_phone in {OLD_EMERGENCY_PHONE, ""}:
        updates["emergency_phone"] = ""
    if settings_obj.email in {OLD_EMAIL, ""}:
        updates["email"] = ""
    if settings_obj.street_address in {"", NEW_STREET}:
        updates["street_address"] = NEW_STREET
    if settings_obj.city in {"", NEW_CITY}:
        updates["city"] = NEW_CITY
    if settings_obj.region in {"", NEW_REGION}:
        updates["region"] = NEW_REGION
    if settings_obj.postal_code in {"", NEW_POSTAL}:
        updates["postal_code"] = NEW_POSTAL
    if settings_obj.request_prefix in {OLD_REQUEST_PREFIX, "", "SAM"}:
        updates["request_prefix"] = "SAM"

    hours = settings_obj.hours or {}
    if hours and (
        all("24-hour dispatch" in str(value) for key, value in hours.items() if key != "note")
        or "sample schedule" in str(hours.get("note", "")).lower()
    ):
        updates["hours"] = {}
    notifications = settings_obj.notification_emails or []
    if notifications == [OLD_EMAIL]:
        updates["notification_emails"] = []
    if settings_obj.service_region == "Greater Toronto Area & surrounding regions":
        updates["service_region"] = f"{NEW_CITY}, {NEW_REGION}"
    if "Demonstration website" in (settings_obj.demo_notice or ""):
        updates["demo_notice"] = (
            "Development sample fleet listings are illustrative and do not "
            "represent confirmed SAM Services Group equipment."
        )
    updates["is_configured"] = True

    for field, value in updates.items():
        setattr(settings_obj, field, value)
    settings_obj.save()


def backwards(apps, schema_editor):
    CompanySettings = apps.get_model("content", "CompanySettings")
    settings_obj = CompanySettings.objects.first()
    if settings_obj is None:
        return
    if settings_obj.company_name == NEW_COMPANY_NAME:
        settings_obj.company_name = OLD_COMPANY_NAME_SAMPLE
    if settings_obj.primary_phone == NEW_PHONE:
        settings_obj.primary_phone = OLD_PHONE
    if settings_obj.request_prefix == "SAM":
        settings_obj.request_prefix = OLD_REQUEST_PREFIX
    if settings_obj.street_address == NEW_STREET:
        settings_obj.street_address = ""
    if settings_obj.postal_code == NEW_POSTAL:
        settings_obj.postal_code = ""
    settings_obj.save()


class Migration(migrations.Migration):
    dependencies = [
        ("content", "0002_companysettings_postal_code_and_more"),
    ]

    operations = [
        migrations.RunPython(forwards, backwards),
    ]
