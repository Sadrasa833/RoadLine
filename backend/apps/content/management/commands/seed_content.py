"""Seed editable SAM Services Group development content.

The active service catalogue comes from ``apps.services.catalog``. Only
supplied business facts (name, phone, address) are seeded as verified;
unknown details such as email and business hours stay blank unless an
operator has already supplied them (re-seeding never clears operator-entered
contact or integration values, only known old demonstration values).
Pre-rebrand sample fleet units are retired rather than deleted, and fleet and
driver records created here are marked as demonstration records.
"""
from datetime import date

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.content.models import CompanySettings, Faq, Testimonial, WebsitePage
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle, VehicleCategory
from apps.locations.models import ServiceArea
from apps.services.catalog import (
    CATALOG_CONTENT,
    CATALOG_FAQS,
    CATALOG_SLUG_SET,
    DEFAULT_PRICE_NOTE,
    GENERAL_FAQS,
    SAM_SERVICE_CATALOG,
)
from apps.services.models import Service

COMPANY_NAME = "SAM Services Group"
PRIMARY_PHONE = "647-581-0088"
STREET_ADDRESS = "642 Sheppard Ave East"
CITY = "Toronto"
REGION = "Ontario"
POSTAL_CODE = "M2K 1B9"

# Values written by the pre-rebrand demonstration seed. Re-seeding clears only
# these known demo values (or empty values) for fields the business has not
# supplied; anything an operator has entered is preserved.
OLD_DEMO_EMAILS = {"dispatch@roadline.example"}
OLD_DEMO_EMERGENCY_PHONES = {"1-800-555-0199", "(416) 555-0147"}


def _is_old_demo_hours(hours) -> bool:
    """True when hours are empty or still hold the old sample schedule."""
    if not hours:
        return True
    if not isinstance(hours, dict):
        return False
    note = str(hours.get("note", "")).lower()
    if "sample schedule" in note:
        return True
    values = [str(value) for key, value in hours.items() if key != "note"]
    return bool(values) and all("24-hour dispatch" in value for value in values)


def _is_old_demo_social_links(social_links) -> bool:
    """True when social links are empty or still reference the old brand."""
    if not social_links:
        return True
    if not isinstance(social_links, dict):
        return False
    return any("roadline" in str(value).lower() for value in social_links.values())

PAGES = [
    {
        "slug": "privacy-policy",
        "title": "Privacy Policy",
        "subtitle": "How this website collects, uses, and protects information.",
        "body": f"""This privacy policy is a template prepared for the {COMPANY_NAME} website. It must be reviewed by qualified legal counsel and updated with verified legal details before launch.

## Information we collect
When you submit a service request or contact form, we collect the information you provide, including your name, phone number, email address, service details, pickup and destination information, and any notes you choose to share. We may also collect basic technical information required to operate and secure the website.

## How we use information
We use the information to review and coordinate service requests, respond to enquiries, provide updates, maintain operational records, and improve the website. We do not sell personal information.

## Sharing
Information may be shared with service providers or team members involved in fulfilling a request, or where required by law. We do not store payment card details on this website.

## Retention and security
We retain information only as long as needed for the purposes above and for legitimate business or legal requirements. We use reasonable technical and organizational safeguards, but no internet transmission is completely secure.

## Your choices
You can contact us to ask about access, correction, or deletion of the personal information you have submitted, subject to applicable law and record-keeping obligations.

## Contact
Questions about privacy can be directed to {COMPANY_NAME} at {PRIMARY_PHONE} or {STREET_ADDRESS}, {CITY}, {REGION} {POSTAL_CODE}.""",
        "seo_title": f"Privacy Policy | {COMPANY_NAME}",
        "seo_description": "How service request and contact information is collected, used, and protected.",
    },
    {
        "slug": "terms-and-conditions",
        "title": "Terms and Conditions",
        "subtitle": "Terms for using this website and requesting services.",
        "body": f"""This terms and conditions page is a template prepared for the {COMPANY_NAME} website. It is not legal advice and must be reviewed and adapted by qualified counsel before launch.

## Request submission
Submitting a request through this website is an invitation for {COMPANY_NAME} to review the job. It does not create a confirmed service contract, guarantee a response time, or lock in pricing. A job is confirmed only after dispatch accepts the request and communicates the applicable terms.

## Pricing and payment
Pricing depends on the service, equipment, distance, access, timing, and conditions. Quotes may change if the facts at the scene differ materially from the information provided. This website does not accept payment card details.

## Customer responsibilities
You agree to provide accurate information about the vehicle, equipment, load, location, condition, and access. You are responsible for removing personal valuables where practical and for disclosing known hazards or unsafe conditions.

## Service limitations
Service availability, equipment, response times, and geographic coverage are subject to operational conditions. We may decline or stop a job when it cannot be completed safely or lawfully. Directions from emergency services and authorities take precedence.

## Liability and disputes
Any service performed is subject to the final written terms provided or agreed at the time of booking. Nothing on this page is a substitute for a reviewed service agreement.

## Contact
For questions about these terms, contact {COMPANY_NAME} at {PRIMARY_PHONE} or {STREET_ADDRESS}, {CITY}, {REGION} {POSTAL_CODE}.""",
        "seo_title": f"Terms and Conditions | {COMPANY_NAME}",
        "seo_description": "Terms governing use of this website and service requests.",
    },
]

FLEET = [
    {
        "name": "Flatbed Sample Unit",
        "unit_number": "DEMO-FLATBED-01",
        "category": "Flatbed",
        "description": "Development sample record only. Not a confirmed SAM Services Group vehicle.",
        "image_url": "/images/service-flatbed.jpg",
        "capacity_kg": 3500,
        "deck_length_m": 5.5,
        "featured": True,
        "sort_order": 10,
    },
    {
        "name": "Roadside Support Sample Unit",
        "unit_number": "DEMO-ROADSIDE-01",
        "category": "Roadside Support",
        "description": "Development sample record only. Not a confirmed SAM Services Group vehicle.",
        "image_url": "/images/service-roadside.jpg",
        "capacity_kg": None,
        "deck_length_m": None,
        "featured": False,
        "sort_order": 20,
    },
    {
        "name": "Transport Sample Unit",
        "unit_number": "DEMO-TRANSPORT-01",
        "category": "Transport",
        "description": "Development sample record only. Not a confirmed SAM Services Group vehicle.",
        "image_url": "/images/service-equipment.jpg",
        "capacity_kg": 5443,
        "deck_length_m": 6.5,
        "featured": True,
        "sort_order": 30,
    },
]


def _normalize_description(text: str) -> str:
    paragraphs = []
    for block in text.strip().split("\n\n"):
        lines = [line.strip() for line in block.splitlines() if line.strip()]
        if lines:
            paragraphs.append(" ".join(lines))
    return "\n\n".join(paragraphs)


class Command(BaseCommand):
    help = "Create or update SAM Services Group website content."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG and not settings.DEMO_CONTENT_ENABLED:
            raise CommandError(
                "Sample content is disabled in this environment. Set "
                "DEMO_CONTENT_ENABLED=true only for an intentional demonstration "
                "deployment."
            )
        self.stdout.write("Seeding SAM Services Group content...")

        settings_obj = CompanySettings.objects.first() or CompanySettings()
        settings_obj.company_name = COMPANY_NAME
        settings_obj.legal_name = COMPANY_NAME
        settings_obj.tagline = "Roadside assistance, towing, and transportation."
        settings_obj.description = (
            "SAM Services Group provides roadside assistance, towing, and "
            "transportation services. Submit a request online and a dispatcher "
            "will follow up to confirm availability, details, and pricing."
        )
        settings_obj.hero_eyebrow = f"{CITY}, {REGION}"
        settings_obj.hero_title = "Roadside help. Towing."
        settings_obj.hero_highlight = "Transportation."
        settings_obj.hero_subtitle = (
            "Tell us what you need and where you are. A dispatcher reviews every "
            "request before confirming availability, timing, and pricing."
        )
        settings_obj.hero_image_url = "/images/hero-tow-truck.jpg"
        settings_obj.primary_phone = PRIMARY_PHONE
        # Unknown contact and integration values are never invented. The seed
        # only blanks them when they are already empty or still hold known old
        # demonstration values, so operator-entered details survive re-seeding.
        emergency = (settings_obj.emergency_phone or "").strip()
        if not emergency or emergency in OLD_DEMO_EMERGENCY_PHONES:
            settings_obj.emergency_phone = ""
        email = (settings_obj.email or "").strip()
        if (
            not email
            or email.lower() in OLD_DEMO_EMAILS
            or "roadline" in email.lower()
        ):
            settings_obj.email = ""
        settings_obj.street_address = STREET_ADDRESS
        settings_obj.city = CITY
        settings_obj.region = REGION
        settings_obj.postal_code = POSTAL_CODE
        settings_obj.service_region = f"{CITY}, {REGION}"
        if _is_old_demo_hours(settings_obj.hours):
            settings_obj.hours = {}
        if _is_old_demo_social_links(settings_obj.social_links):
            settings_obj.social_links = {}
        notifications = settings_obj.notification_emails or []
        if not notifications or all(
            "roadline" in str(address).lower() for address in notifications
        ):
            settings_obj.notification_emails = []
        settings_obj.request_prefix = "SAM"
        settings_obj.demo_notice = (
            "Development sample fleet listings are illustrative and do not "
            "represent confirmed SAM Services Group equipment."
        )
        settings_obj.is_configured = True
        settings_obj.save()
        self.stdout.write("  Company settings ready.")

        # Retire legacy services without deleting them: historical requests and
        # invoices keep their foreign key and original titles.
        Service.objects.exclude(slug__in=CATALOG_SLUG_SET).update(
            is_active=False,
            is_legacy=True,
            category=Service.Category.LEGACY,
            featured=False,
        )

        service_map = {}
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
                    "seo_title": f'{entry["title"]} | {COMPANY_NAME}',
                    "seo_description": entry["summary"],
                },
            )
            service_map[service.slug] = service

        for entry in SAM_SERVICE_CATALOG:
            service = service_map[entry["slug"]]
            service.related_services.set(
                [
                    service_map[slug]
                    for slug in entry["related"]
                    if slug in service_map
                ]
            )
        self.stdout.write(f"  {len(service_map)} catalog services ready.")

        # Hide FAQs attached to retired services; they are retained for history.
        Faq.objects.filter(
            is_published=True,
            service__isnull=False,
        ).exclude(service__slug__in=CATALOG_SLUG_SET, service__is_active=True, service__is_legacy=False).update(
            is_published=False
        )
        Faq.objects.filter(is_published=True, service__isnull=True).update(
            is_published=False
        )
        for index, (question, answer) in enumerate(GENERAL_FAQS, start=1):
            Faq.objects.update_or_create(
                question=question,
                service=None,
                defaults={
                    "answer": answer,
                    "category": Faq.Category.GENERAL,
                    "sort_order": index * 10,
                    "is_published": True,
                },
            )
        service_faq_count = 0
        for slug, items in CATALOG_FAQS.items():
            service = service_map[slug]
            for index, (question, answer) in enumerate(items, start=1):
                Faq.objects.update_or_create(
                    question=question,
                    service=service,
                    defaults={
                        "answer": answer,
                        "category": Faq.Category.SERVICE,
                        "sort_order": index * 10,
                        "is_published": True,
                    },
                )
                service_faq_count += 1
        self.stdout.write(
            f"  {len(GENERAL_FAQS)} general and {service_faq_count} service FAQs ready."
        )

        # Coverage was not supplied, so remove only old sample coverage listings
        # instead of inventing SAM coverage claims.
        removed_areas, _ = ServiceArea.objects.filter(is_sample=True).delete()
        if removed_areas:
            self.stdout.write("  Removed old sample coverage listings.")
        self.stdout.write("  No coverage areas seeded (coverage not supplied).")

        # Remove old demonstration fleet/driver/testimonial rows, then create
        # clearly labelled SAM sample records for local development.
        Vehicle.objects.filter(is_demo=True).delete()
        Driver.objects.filter(is_demo=True).delete()
        Testimonial.objects.filter(is_sample=True).delete()

        category_names = ["Flatbed", "Roadside Support", "Transport"]
        category_map = {}
        for index, name in enumerate(category_names, start=1):
            category, _ = VehicleCategory.objects.update_or_create(
                name=name,
                defaults={
                    "slug": name.lower().replace(" ", "-"),
                    "description": f"{name} vehicle category.",
                    "sort_order": index * 10,
                    "is_active": True,
                },
            )
            category_map[name] = category

        for index, unit in enumerate(FLEET, start=1):
            Vehicle.objects.update_or_create(
                unit_number=unit["unit_number"],
                defaults={
                    "name": unit["name"],
                    "category": category_map[unit["category"]],
                    "description": unit["description"],
                    "image_url": unit["image_url"],
                    "plate_number": f"DEMO-{index:03d}",
                    "capacity_kg": unit["capacity_kg"],
                    "deck_length_m": unit["deck_length_m"],
                    "specs": [
                        {"label": "Record type", "value": "Development sample"},
                        {"label": "Details", "value": "Confirmed at booking"},
                    ],
                    "availability": Vehicle.Availability.AVAILABLE,
                    "is_active": True,
                    "is_featured": unit["featured"],
                    "is_demo": True,
                    "sort_order": unit["sort_order"],
                },
            )
        self.stdout.write(f"  {len(FLEET)} sample fleet units ready.")

        # Retire pre-rebrand sample units (DEMO-* rows outside the SAM sample
        # set). They are kept for historical assignment references but are
        # never shown publicly or offered for new selection.
        sam_units = {unit["unit_number"] for unit in FLEET}
        retired_units = (
            Vehicle.objects.filter(
                unit_number__startswith="DEMO-", is_active=True
            )
            .exclude(unit_number__in=sam_units)
            .update(is_active=False, is_featured=False)
        )
        if retired_units:
            self.stdout.write(
                f"  Retired {retired_units} old sample fleet unit(s)."
            )

        # Remove empty pre-rebrand categories, and deactivate categories whose
        # remaining units are all retired sample rows so old fleet groupings
        # leave the public category filter.
        for category in VehicleCategory.objects.exclude(name__in=category_names):
            vehicles = category.vehicles.all()
            if not vehicles.exists():
                category.delete()
            elif (
                not vehicles.filter(is_active=True).exists()
                and not vehicles.exclude(unit_number__startswith="DEMO-").exists()
            ):
                category.is_active = False
                category.save()

        for index, name in enumerate(["Sample Driver A", "Sample Driver B"], start=1):
            Driver.objects.update_or_create(
                full_name=name,
                defaults={
                    "phone": "",
                    "email": "",
                    "licence_number": f"DEMO-G-{index:03d}",
                    "licence_class": "G",
                    "employment_status": Driver.EmploymentStatus.ACTIVE,
                    "availability": Driver.Availability.AVAILABLE,
                    "notes": "Development sample record. Not a real driver.",
                    "is_demo": True,
                },
            )
        self.stdout.write("  2 sample drivers ready.")

        for page_data in PAGES:
            WebsitePage.objects.update_or_create(
                slug=page_data["slug"],
                defaults={
                    **page_data,
                    "template": WebsitePage.Template.LEGAL,
                    "is_published": True,
                    "last_reviewed_at": date(2026, 12, 16),
                },
            )
        self.stdout.write("  Legal pages ready.")

        self.stdout.write(
            self.style.SUCCESS(
                "SAM content seeded. Unknown fields such as email and hours remain "
                "blank until verified details are configured."
            )
        )
