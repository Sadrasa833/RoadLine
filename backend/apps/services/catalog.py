"""SAM Services Group service catalogue and conditional request rules.

This module is the single backend source of truth for the active catalogue.
The frontend mirrors the same slugs, categories, and conditional fields in
``frontend/lib/catalog.ts``.
"""
from __future__ import annotations

from decimal import Decimal, InvalidOperation

YES_NO_UNSURE = [
    ("yes", "Yes"),
    ("no", "No"),
    ("not_sure", "Not sure"),
]

FUEL_TYPES = [
    ("regular", "Regular unleaded"),
    ("midgrade", "Midgrade"),
    ("premium", "Premium"),
    ("diesel", "Diesel"),
    ("other", "Other"),
    ("not_sure", "Not sure"),
]

TIRE_ISSUES = [
    ("flat_tire", "Flat tire"),
    ("spare_installation", "Need spare tire installed"),
    ("tire_change", "Tire change / swap"),
    ("other", "Other tire issue"),
]

TIRE_POSITIONS = [
    ("front_left", "Front left"),
    ("front_right", "Front right"),
    ("rear_left", "Rear left"),
    ("rear_right", "Rear right"),
    ("multiple", "Multiple tires"),
    ("not_sure", "Not sure"),
]

BATTERY_ISSUES = [
    ("dead_battery", "Battery appears dead"),
    ("needs_boost", "Needs a boost / jump start"),
    ("battery_replacement", "Battery replacement"),
    ("other", "Other battery issue"),
]

WATERCRAFT_TYPES = [
    ("boat", "Boat"),
    ("jet_ski", "Jet ski / personal watercraft"),
    ("other", "Other watercraft"),
]

TRAILER_INCLUDED = [
    ("yes", "Yes, trailer is included"),
    ("no", "No trailer"),
    ("not_sure", "Not sure"),
]

LOAD_TYPES = [
    ("container", "Container"),
    ("cargo", "Cargo"),
    ("utility_trailer", "Utility trailer"),
    ("other", "Other"),
]

MOTORCYCLE_CONDITIONS = [
    ("running", "Running and can roll"),
    ("not_running", "Not running"),
    ("damaged", "Damaged"),
    ("not_sure", "Not sure"),
]

CONTAINER_TYPES = [
    ("box", "Box container"),
    ("sea", "Sea container"),
    ("not_sure", "Not sure"),
]

EQUIPMENT_RUNNING = [
    ("yes", "Operational / can be driven or loaded"),
    ("no", "Not operational"),
    ("not_sure", "Not sure"),
]

STONE_PACKAGING = [
    ("crated", "Crated"),
    ("pallets", "On pallets"),
    ("loose", "Loose / bundles"),
    ("not_sure", "Not sure"),
]


class CatalogValidationError(Exception):
    """Raised when a service-specific request payload is invalid."""

    def __init__(self, errors: dict):
        super().__init__("Invalid service request details.")
        self.errors = errors


def _field(
    label,
    field_type="text",
    *,
    required=False,
    choices=None,
    max_length=500,
    min_value=None,
    max_value=None,
    help_text="",
):
    return {
        "label": label,
        "type": field_type,
        "required": required,
        "choices": choices or [],
        "max_length": max_length,
        "min_value": min_value,
        "max_value": max_value,
        "help_text": help_text,
    }


def _equipment_fields(*, attachments=False):
    fields = {
        "equipment_dimensions": _field(
            "Equipment dimensions (L x W x H)",
            required=True,
            max_length=200,
            help_text="Approximate dimensions are acceptable if noted.",
        ),
        "equipment_weight": _field(
            "Equipment weight",
            required=True,
            max_length=100,
            help_text="Include the unit (lb or kg).",
        ),
        "equipment_operational": _field(
            "Is the equipment operational?",
            field_type="choice",
            required=True,
            choices=EQUIPMENT_RUNNING,
        ),
        "transport_details": _field(
            "Loading / transport details",
            required=True,
            max_length=1000,
            help_text="Loading method, access limits, attachments, or special handling.",
        ),
    }
    if attachments:
        fields["attachment_details"] = _field(
            "Attachments",
            required=False,
            max_length=500,
            help_text="List any buckets, forks, implements, or attachments.",
        )
    return fields


CATEGORY_DEFINITIONS = [
    {
        "key": "roadside_assistance",
        "label": "Roadside Assistance",
        "description": "Fuel delivery, tire services, battery services, and lockouts.",
    },
    {
        "key": "towing",
        "label": "Towing Services",
        "description": "Towing for cars, medium-duty vehicles, watercraft, trailers, containers, and motorcycles.",
    },
    {
        "key": "transportation",
        "label": "Transportation",
        "description": "Transportation services up to 12,000 lb.",
    },
]

LEGACY_CATEGORY_KEY = "legacy"
LEGACY_CATEGORY_LABEL = "Legacy / uncategorized"

ACTIVE_CATEGORY_KEYS = tuple(item["key"] for item in CATEGORY_DEFINITIONS)
SERVICE_CATEGORY_LABELS = {
    **{item["key"]: item["label"] for item in CATEGORY_DEFINITIONS},
    LEGACY_CATEGORY_KEY: LEGACY_CATEGORY_LABEL,
}
CATEGORY_DESCRIPTIONS = {
    item["key"]: item["description"] for item in CATEGORY_DEFINITIONS
}

SAM_SERVICE_CATALOG = [
    # Roadside Assistance
    {
        "slug": "fuel-delivery",
        "title": "Fuel Delivery",
        "category": "roadside_assistance",
        "summary": "Fuel delivered to your vehicle's location when you run out.",
        "icon": "fuel",
        "hero_image_url": "/images/service-roadside.jpg",
        "featured": True,
        "sort_order": 10,
        "requires_destination": False,
        "requires_vehicle_type": False,
        "detail_fields": {
            "fuel_type": _field(
                "Fuel type",
                field_type="choice",
                required=True,
                choices=FUEL_TYPES,
            ),
            "fuel_amount_note": _field(
                "How much fuel do you need?",
                required=False,
                max_length=120,
                help_text="For example, a few litres to reach a gas station.",
            ),
        },
        "related": ["battery-services", "tire-services", "lockouts"],
    },
    {
        "slug": "tire-services",
        "title": "Tire Services",
        "category": "roadside_assistance",
        "summary": "Roadside tire help, including flat tires and spare tire installation.",
        "icon": "disc",
        "hero_image_url": "/images/service-roadside.jpg",
        "featured": True,
        "sort_order": 20,
        "requires_destination": False,
        "requires_vehicle_type": False,
        "detail_fields": {
            "tire_issue": _field(
                "Tire issue",
                field_type="choice",
                required=True,
                choices=TIRE_ISSUES,
            ),
            "tire_position": _field(
                "Which tire?",
                field_type="choice",
                required=False,
                choices=TIRE_POSITIONS,
            ),
            "tire_size": _field(
                "Tire size (if known)",
                required=False,
                max_length=80,
            ),
            "spare_available": _field(
                "Is a spare tire available?",
                field_type="choice",
                required=False,
                choices=YES_NO_UNSURE,
            ),
        },
        "related": ["fuel-delivery", "battery-services", "lockouts"],
    },
    {
        "slug": "battery-services",
        "title": "Battery Services",
        "category": "roadside_assistance",
        "summary": "Battery boosts and battery service at your vehicle's location.",
        "icon": "battery-charging",
        "hero_image_url": "/images/service-roadside.jpg",
        "featured": True,
        "sort_order": 30,
        "requires_destination": False,
        "requires_vehicle_type": False,
        "detail_fields": {
            "battery_issue": _field(
                "Battery issue",
                field_type="choice",
                required=True,
                choices=BATTERY_ISSUES,
            ),
            "battery_notes": _field(
                "Battery details",
                required=False,
                max_length=500,
                help_text="Tell us what the vehicle is doing (for example, no lights or clicking).",
            ),
        },
        "related": ["fuel-delivery", "tire-services", "lockouts"],
    },
    {
        "slug": "lockouts",
        "title": "Lockouts",
        "category": "roadside_assistance",
        "summary": "Lockout assistance for drivers locked out of their vehicle.",
        "icon": "key-round",
        "hero_image_url": "/images/service-roadside.jpg",
        "featured": True,
        "sort_order": 40,
        "requires_destination": False,
        "requires_vehicle_type": True,
        "detail_fields": {
            "lockout_details": _field(
                "Lockout details",
                required=False,
                max_length=500,
                help_text="Describe where the keys are and any access considerations.",
            ),
        },
        "related": ["fuel-delivery", "tire-services", "battery-services"],
    },
    # Towing Services
    {
        "slug": "car-medium-duty-towing-flatbed",
        "title": "Car and Medium-Duty Vehicle Towing (Flatbed)",
        "category": "towing",
        "summary": "Flatbed towing for cars, SUVs, vans, and medium-duty vehicles.",
        "icon": "truck",
        "hero_image_url": "/images/service-flatbed.jpg",
        "featured": True,
        "sort_order": 50,
        "requires_destination": True,
        "requires_vehicle_type": True,
        "detail_fields": {
            "vehicle_dimensions": _field(
                "Vehicle dimensions or size",
                required=True,
                max_length=200,
                help_text="Approximate length, width, or vehicle class if exact dimensions are unknown.",
            ),
            "vehicle_weight": _field(
                "Vehicle weight (if known)",
                required=False,
                max_length=100,
            ),
            "cargo_details": _field(
                "Cargo or vehicle details",
                required=False,
                max_length=800,
                help_text="Note any cargo, modifications, low clearance, or loading constraints.",
            ),
        },
        "related": ["motorcycle-towing", "boats-jet-skis-towing", "battery-services"],
    },
    {
        "slug": "boats-jet-skis-towing",
        "title": "Boats & Jet Skis Towing",
        "category": "towing",
        "summary": "Towing for boats, jet skis, and personal watercraft.",
        "icon": "ship-wheel",
        "hero_image_url": "/images/service-medium-duty.jpg",
        "featured": True,
        "sort_order": 60,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": {
            "watercraft_type": _field(
                "Watercraft type",
                field_type="choice",
                required=True,
                choices=WATERCRAFT_TYPES,
            ),
            "watercraft_length": _field(
                "Watercraft length",
                required=True,
                max_length=100,
                help_text="Include the unit (ft or m).",
            ),
            "watercraft_weight": _field(
                "Watercraft weight (if known)",
                required=False,
                max_length=100,
            ),
            "trailer_included": _field(
                "Is a trailer included?",
                field_type="choice",
                required=True,
                choices=TRAILER_INCLUDED,
            ),
            "cargo_details": _field(
                "Additional transport details",
                required=False,
                max_length=800,
            ),
        },
        "related": ["car-medium-duty-towing-flatbed", "containers-cargo-utility-trailer-towing", "motorcycle-towing"],
    },
    {
        "slug": "containers-cargo-utility-trailer-towing",
        "title": "Containers, Cargo & Utility Trailer Towing",
        "category": "towing",
        "summary": "Towing for containers, cargo loads, and utility trailers.",
        "icon": "container",
        "hero_image_url": "/images/service-container.jpg",
        "featured": True,
        "sort_order": 70,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": {
            "load_type": _field(
                "Load type",
                field_type="choice",
                required=True,
                choices=LOAD_TYPES,
            ),
            "load_dimensions": _field(
                "Load dimensions",
                required=True,
                max_length=200,
                help_text="Approximate length, width, and height.",
            ),
            "load_weight": _field(
                "Load weight",
                required=True,
                max_length=100,
                help_text="Estimated weight is acceptable if noted.",
            ),
            "cargo_details": _field(
                "Cargo details",
                required=False,
                max_length=800,
                help_text="Describe the cargo, trailer configuration, or loading constraints.",
            ),
        },
        "related": ["car-medium-duty-towing-flatbed", "boats-jet-skis-towing", "box-sea-containers"],
    },
    {
        "slug": "motorcycle-towing",
        "title": "Motorcycle Towing",
        "category": "towing",
        "summary": "Towing and secure transport for motorcycles.",
        "icon": "bike",
        "hero_image_url": "/images/service-motorcycle.jpg",
        "featured": True,
        "sort_order": 80,
        "requires_destination": True,
        "requires_vehicle_type": True,
        "detail_fields": {
            "motorcycle_condition": _field(
                "Motorcycle condition",
                field_type="choice",
                required=True,
                choices=MOTORCYCLE_CONDITIONS,
            ),
            "vehicle_dimensions": _field(
                "Motorcycle dimensions or size",
                required=False,
                max_length=200,
            ),
            "vehicle_weight": _field(
                "Motorcycle weight (if known)",
                required=False,
                max_length=100,
            ),
            "cargo_details": _field(
                "Motorcycle details",
                required=False,
                max_length=800,
                help_text="Note any damage, fairings, saddlebags, or loading constraints.",
            ),
        },
        "related": ["car-medium-duty-towing-flatbed", "battery-services", "tire-services"],
    },
    # Transportation (up to 12,000 lb)
    {
        "slug": "forklift",
        "title": "Forklift",
        "category": "transportation",
        "summary": "Transportation for forklifts up to 12,000 lb.",
        "icon": "forklift",
        "hero_image_url": "/images/service-equipment.jpg",
        "featured": True,
        "sort_order": 90,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": _equipment_fields(attachments=True),
        "related": ["bobcat", "machinery", "tractors"],
    },
    {
        "slug": "bobcat",
        "title": "Bobcat",
        "category": "transportation",
        "summary": "Transportation for Bobcat units and attachments up to 12,000 lb.",
        "icon": "construction",
        "hero_image_url": "/images/service-equipment.jpg",
        "featured": True,
        "sort_order": 100,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": _equipment_fields(attachments=True),
        "related": ["forklift", "machinery", "tractors"],
    },
    {
        "slug": "tractors",
        "title": "Tractors",
        "category": "transportation",
        "summary": "Transportation for tractors up to 12,000 lb.",
        "icon": "tractor",
        "hero_image_url": "/images/service-equipment.jpg",
        "featured": True,
        "sort_order": 110,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": _equipment_fields(),
        "related": ["forklift", "bobcat", "machinery"],
    },
    {
        "slug": "machinery",
        "title": "Machinery",
        "category": "transportation",
        "summary": "Transportation for machinery up to 12,000 lb.",
        "icon": "cog",
        "hero_image_url": "/images/fleet-heavy.jpg",
        "featured": True,
        "sort_order": 120,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": _equipment_fields(attachments=True),
        "related": ["forklift", "bobcat", "tractors"],
    },
    {
        "slug": "stone-slabs",
        "title": "Stone & Slabs",
        "category": "transportation",
        "summary": "Transportation for stone and slabs up to 12,000 lb.",
        "icon": "layers",
        "hero_image_url": "/images/service-container.jpg",
        "featured": True,
        "sort_order": 130,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": {
            "load_dimensions": _field(
                "Load dimensions",
                required=True,
                max_length=200,
                help_text="Approximate length, width, height, and thickness.",
            ),
            "load_weight": _field(
                "Load weight",
                required=True,
                max_length=100,
                help_text="Estimated weight is acceptable if noted.",
            ),
            "cargo_details": _field(
                "Stone / slab details",
                required=True,
                max_length=800,
                help_text="Describe the stone or slabs, quantity, and packaging.",
            ),
            "packaging": _field(
                "Packaging",
                field_type="choice",
                required=False,
                choices=STONE_PACKAGING,
            ),
            "transport_details": _field(
                "Loading / transport details",
                required=False,
                max_length=1000,
                help_text="Loading equipment, access limits, or special handling.",
            ),
        },
        "related": ["machinery", "box-sea-containers", "forklift"],
    },
    {
        "slug": "box-sea-containers",
        "title": "Box & Sea Containers (up to 24 ft)",
        "category": "transportation",
        "summary": "Transportation for box and sea containers up to 24 ft and 12,000 lb.",
        "icon": "package",
        "hero_image_url": "/images/service-container.jpg",
        "featured": True,
        "sort_order": 140,
        "requires_destination": True,
        "requires_vehicle_type": False,
        "detail_fields": {
            "container_type": _field(
                "Container type",
                field_type="choice",
                required=True,
                choices=CONTAINER_TYPES,
            ),
            "container_length_ft": _field(
                "Container length (ft)",
                field_type="number",
                required=True,
                min_value=Decimal("0.1"),
                max_value=Decimal("24"),
                help_text="Maximum 24 ft.",
            ),
            "container_dimensions": _field(
                "Container width and height",
                required=False,
                max_length=200,
            ),
            "container_weight": _field(
                "Container weight (including cargo)",
                required=True,
                max_length=100,
                help_text="Estimated weight is acceptable if noted.",
            ),
            "cargo_details": _field(
                "Cargo details",
                required=True,
                max_length=800,
            ),
            "transport_details": _field(
                "Loading / transport details",
                required=False,
                max_length=1000,
                help_text="Loading equipment, access limits, or placement requirements.",
            ),
        },
        "related": ["containers-cargo-utility-trailer-towing", "stone-slabs", "machinery"],
    },
]

CATALOG_BY_SLUG = {item["slug"]: item for item in SAM_SERVICE_CATALOG}
CATALOG_SLUGS = tuple(CATALOG_BY_SLUG)
CATALOG_SLUG_SET = frozenset(CATALOG_SLUGS)


def get_catalog_service(slug: str | None) -> dict | None:
    if not slug:
        return None
    return CATALOG_BY_SLUG.get(slug)


def is_catalog_service(service) -> bool:
    return bool(
        service
        and service.slug in CATALOG_SLUG_SET
        and getattr(service, "is_active", False)
        and not getattr(service, "is_legacy", False)
    )


def effective_category_key(service) -> str:
    if service is None:
        return LEGACY_CATEGORY_KEY
    category = getattr(service, "category", None)
    if getattr(service, "is_legacy", False) or category not in ACTIVE_CATEGORY_KEYS:
        return LEGACY_CATEGORY_KEY
    return category


def effective_category_label(service) -> str:
    return SERVICE_CATEGORY_LABELS[effective_category_key(service)]


def validate_service_details(slug: str, details) -> dict:
    spec = get_catalog_service(slug)
    if spec is None:
        raise CatalogValidationError({"service_slug": "Choose a valid service."})
    if details in (None, ""):
        details = {}
    if not isinstance(details, dict):
        raise CatalogValidationError({"service_details": "Enter service details as an object."})

    fields = spec["detail_fields"]
    errors: dict[str, str] = {}
    cleaned: dict[str, str] = {}

    for key in details:
        if key not in fields:
            errors[key] = "Unexpected field for this service."

    for name, definition in fields.items():
        raw = details.get(name)
        if raw is None:
            value = ""
        elif isinstance(raw, (str, int, float, Decimal)):
            value = str(raw).strip()
        else:
            errors[name] = f"{definition['label']} must be a single value."
            continue

        if not value:
            if definition["required"]:
                errors[name] = f"{definition['label']} is required."
            continue

        max_length = definition["max_length"]
        if len(value) > max_length:
            errors[name] = f"{definition['label']} must be {max_length} characters or fewer."
            continue

        field_type = definition["type"]
        if field_type == "choice":
            allowed = {choice[0] for choice in definition["choices"]}
            if value not in allowed:
                errors[name] = f"Choose a valid {definition['label'].lower()}."
                continue
        elif field_type == "number":
            try:
                numeric = Decimal(value)
            except (InvalidOperation, ValueError):
                errors[name] = f"Enter a valid number for {definition['label'].lower()}."
                continue
            if definition["min_value"] is not None and numeric < definition["min_value"]:
                errors[name] = (
                    f"{definition['label']} must be at least {definition['min_value']}."
                )
                continue
            if definition["max_value"] is not None and numeric > definition["max_value"]:
                errors[name] = (
                    f"{definition['label']} must be {definition['max_value']} or less."
                )
                continue

        cleaned[name] = value

    if errors:
        raise CatalogValidationError(errors)
    return cleaned


def validate_request_details(
    slug: str,
    *,
    details,
    destination_address="",
    destination_city="",
    destination_unknown=False,
    vehicle_type="",
) -> tuple[dict, dict]:
    """Return ``(cleaned_details, errors)`` for the conditional base fields."""
    errors: dict = {}
    spec = get_catalog_service(slug)
    if spec is None:
        return {}, {"service_slug": "Choose a valid service."}

    if spec["requires_vehicle_type"] and not (vehicle_type or "").strip():
        errors["vehicle_type"] = "Choose a vehicle type for this service."

    if spec["requires_destination"] and not destination_unknown:
        if not (destination_address or "").strip():
            errors["destination_address"] = "Enter the destination address."
        if not (destination_city or "").strip():
            errors["destination_city"] = "Enter the destination city."

    try:
        cleaned = validate_service_details(slug, details)
    except CatalogValidationError as exc:
        errors["service_details"] = exc.errors
        cleaned = {}

    return cleaned, errors

DEFAULT_PRICE_NOTE = (
    "Contact SAM Services Group at 647-581-0088 to confirm availability and pricing."
)

CATALOG_CONTENT = {
    "fuel-delivery": {
        "description": """Running out of fuel is stressful, especially on a busy road or in poor weather. Tell us the fuel type, your vehicle, and your exact location so dispatch can review the request and confirm what can be arranged.

        Fuel delivery is an intake request, not an automatically confirmed booking. A dispatcher reviews the location and vehicle details before confirming availability, timing, and pricing by phone.

        If you are stopped in a live traffic lane or another unsafe position, contact emergency services or roadside safety authorities first and follow their directions.""",
        "benefits": [
            "Fuel type captured up front so dispatch can review the right fuel",
            "Pickup location and vehicle details recorded in one request",
            "A person reviews the request before availability or pricing is confirmed",
            "No card charges or automatic quotes through the website",
        ],
        "process_steps": [
            {"title": "Share the location and fuel type", "description": "Tell us where the vehicle is, what fuel it needs, and how much you need to get moving."},
            {"title": "Dispatch reviews the request", "description": "We review the location, vehicle, and current availability before responding."},
            {"title": "Confirm details by phone", "description": "A dispatcher contacts you to confirm the plan, timing, and pricing."},
            {"title": "Fuel delivery arranged", "description": "Once confirmed, the fuel delivery is coordinated to the agreed location."},
        ],
    },
    "tire-services": {
        "description": """A flat tire or tire problem can stop a trip quickly. Share the tire issue, its position if you know it, and whether a spare is available so dispatch can review the request.

        Some tire issues can be handled at the roadside and others may need a different plan. Dispatch reviews the vehicle, wheel condition, and location before confirming what can be done safely.

        Requests submitted online are reviewed by a person. Availability and pricing are confirmed by phone, and the website never issues an automatic quote or charges a card.""",
        "benefits": [
            "Tire issue and position captured for the dispatcher",
            "Spare availability noted before the response is confirmed",
            "Vehicle and exact location included in one request",
            "Clear phone confirmation before any work is arranged",
        ],
        "process_steps": [
            {"title": "Describe the tire issue", "description": "Share the issue, which tire is affected, and whether a spare is available."},
            {"title": "Dispatch reviews the details", "description": "We review the vehicle, location, and equipment requirements."},
            {"title": "Phone confirmation", "description": "A dispatcher confirms what can be arranged, timing, and pricing."},
            {"title": "Tire service coordinated", "description": "Once confirmed, the appropriate tire service is arranged at your location."},
        ],
    },
    "battery-services": {
        "description": """A dead or weak battery can leave you stranded in a parking lot, driveway, or roadside. Tell us what the vehicle is doing and where it is located so dispatch can review the request.

        Battery services may involve a boost or other battery assistance depending on the vehicle and situation. A dispatcher reviews the details before confirming availability, timing, and pricing by phone.

        Do not attempt to jump-start a vehicle if you are unsure how to do it safely. Follow the vehicle owner's manual and contact emergency services if anyone is at risk.""",
        "benefits": [
            "Battery symptoms captured for dispatch review",
            "Vehicle and location details collected together",
            "A person confirms the plan and pricing by phone",
            "No automatic quotes or card charges on the website",
        ],
        "process_steps": [
            {"title": "Describe the battery issue", "description": "Share what the vehicle is doing and any relevant battery details."},
            {"title": "Dispatch reviews the request", "description": "We review the vehicle, location, and battery service requested."},
            {"title": "Confirm availability and pricing", "description": "A dispatcher contacts you to confirm the response and commercial terms."},
            {"title": "Battery service arranged", "description": "Once confirmed, the battery service is coordinated for your location."},
        ],
    },
    "lockouts": {
        "description": """Being locked out of your vehicle is inconvenient and sometimes unsafe. Share the vehicle type, your exact location, and any access details so dispatch can review the request.

        Lockout requests are reviewed by a person before assistance is arranged. Dispatch confirms availability, timing, and pricing by phone; submitting the form does not lock in a booking.

        If you are stopped in an unsafe location, move to a safe place if you can and follow any directions from emergency services or authorities.""",
        "benefits": [
            "Vehicle type and location recorded for dispatch",
            "Access notes captured to help review the situation",
            "Clear phone confirmation before assistance is arranged",
            "No automatic quotes or card charges through the website",
        ],
        "process_steps": [
            {"title": "Share vehicle and location", "description": "Tell us the vehicle type, exact location, and where the keys are."},
            {"title": "Dispatch reviews the details", "description": "We review the request and confirm what information is still needed."},
            {"title": "Phone confirmation", "description": "A dispatcher confirms availability, timing, and pricing with you."},
            {"title": "Lockout assistance arranged", "description": "Once confirmed, the lockout response is coordinated."},
        ],
    },
    "car-medium-duty-towing-flatbed": {
        "description": """From a breakdown at the curb to a vehicle that will not start in a garage, flatbed towing keeps the vehicle supported on a stable deck. Tell us the vehicle type, its condition, pickup location, and destination so dispatch can review the request.

        Vehicle size, clearance, loading access, and condition all affect the towing plan. Dispatch reviews those details before confirming equipment, availability, and pricing by phone.

        If the destination is not decided yet, use the destination-unknown option and tell us what you know. The online request is an intake step and is not a confirmed job until dispatch confirms the details with you.""",
        "benefits": [
            "Flatbed towing intake for cars and medium-duty vehicles",
            "Vehicle dimensions, weight, and condition captured when relevant",
            "Pickup and destination details recorded for dispatch review",
            "Personal confirmation of availability, equipment, and pricing",
        ],
        "process_steps": [
            {"title": "Share vehicle and locations", "description": "Tell us the vehicle type, condition, pickup location, and destination."},
            {"title": "Dispatch reviews access and equipment", "description": "We review clearance, loading conditions, and destination access."},
            {"title": "Confirm details and pricing", "description": "A dispatcher contacts you to confirm availability, timing, and pricing."},
            {"title": "Flatbed towing coordinated", "description": "Once accepted, the flatbed tow is scheduled as agreed."},
        ],
    },
    "boats-jet-skis-towing": {
        "description": """Moving a boat or jet ski requires attention to the watercraft, its length and weight, and whether a trailer is included. Share those details along with the pickup location and destination so dispatch can review the request.

        Dispatch reviews the watercraft details, trailer arrangement, and access at both locations before confirming equipment, availability, and pricing by phone.

        Online submissions are reviewed by a person. No automatic price is generated and no card is charged through this website.""",
        "benefits": [
            "Watercraft type, length, and trailer status captured up front",
            "Pickup and destination details collected for review",
            "A dispatcher confirms equipment suitability and pricing",
            "No automatic quotes or card charges online",
        ],
        "process_steps": [
            {"title": "Describe the watercraft", "description": "Share the type, length, weight if known, and whether a trailer is included."},
            {"title": "Dispatch reviews the transport", "description": "We review the pickup and destination access and transport requirements."},
            {"title": "Confirm details by phone", "description": "A dispatcher confirms availability, timing, and pricing."},
            {"title": "Towing coordinated", "description": "Once confirmed, the watercraft towing is arranged as agreed."},
        ],
    },
    "containers-cargo-utility-trailer-towing": {
        "description": """Containers, cargo loads, and utility trailers need accurate dimensions and weight before a towing plan can be made. Tell us the load type, approximate dimensions, weight, and both locations so dispatch can review the request.

        Dispatch reviews the load, access at pickup and destination, and any loading constraints before confirming equipment, availability, and pricing by phone.

        If you are unsure of the weight, provide your best estimate and say so. Dispatch can discuss what additional information is needed before confirming the job.""",
        "benefits": [
            "Load type, dimensions, and weight captured for review",
            "Pickup and destination locations required for towing",
            "Cargo and loading notes included for the dispatcher",
            "Phone confirmation of equipment, timing, and pricing",
        ],
        "process_steps": [
            {"title": "Describe the load", "description": "Share the load type, dimensions, weight, and cargo details."},
            {"title": "Share pickup and destination", "description": "Tell us where the load is and where it needs to go."},
            {"title": "Dispatch review and confirmation", "description": "We review access and equipment, then confirm availability and pricing by phone."},
            {"title": "Towing arranged", "description": "Once confirmed, the towing job is scheduled as agreed."},
        ],
    },
    "motorcycle-towing": {
        "description": """Motorcycles need secure handling and appropriate loading equipment. Tell us the motorcycle's condition, size if known, pickup location, and destination so dispatch can review the request.

        Whether the motorcycle runs, rolls, or has damage affects the loading plan. Dispatch reviews those details before confirming equipment, availability, and pricing by phone.

        The website form is an intake step. A request is not confirmed until a dispatcher speaks with you and confirms the arrangements.""",
        "benefits": [
            "Motorcycle condition and details captured up front",
            "Pickup and destination locations collected for review",
            "Dispatch reviews loading requirements before confirmation",
            "No automatic quotes or card charges online",
        ],
        "process_steps": [
            {"title": "Share motorcycle details", "description": "Tell us the condition, size if known, and any damage or accessories."},
            {"title": "Add pickup and destination", "description": "Provide both locations and any access notes."},
            {"title": "Confirm by phone", "description": "A dispatcher confirms availability, loading plan, and pricing."},
            {"title": "Motorcycle towing coordinated", "description": "Once confirmed, the towing is arranged as agreed."},
        ],
    },
    "forklift": {
        "description": """Transporting a forklift requires accurate dimensions, weight, and loading details. Share the forklift's measurements, operational status, attachments, and both locations so dispatch can review the request.

        Dispatch reviews the transport requirements and loading access before confirming availability, equipment, and pricing by phone. Transportation requests on this site are for loads up to 12,000 lb.

        Include any attachments, access limits, or special handling notes in the request. If a detail is unknown, say so rather than guessing.""",
        "benefits": [
            "Dimensions, weight, and operational status captured",
            "Attachment and loading details included for review",
            "Pickup and destination access reviewed before confirmation",
            "Phone confirmation of availability and pricing",
        ],
        "process_steps": [
            {"title": "Share forklift details", "description": "Provide dimensions, weight, operational status, and attachments."},
            {"title": "Add pickup and destination", "description": "Tell us both locations and any loading or access notes."},
            {"title": "Dispatch reviews the request", "description": "We review the transport requirements and confirm details with you."},
            {"title": "Transportation arranged", "description": "Once confirmed, the forklift transportation is scheduled as agreed."},
        ],
    },
    "bobcat": {
        "description": """A Bobcat or compact loader needs the right transport setup for its size, weight, and attachments. Tell us the unit's dimensions, weight, operating condition, and both locations so dispatch can review the request.

        Dispatch reviews loading access, attachment details, and destination requirements before confirming availability and pricing by phone. Transportation requests on this site are for loads up to 12,000 lb.

        Online requests are reviewed by a person and do not create an automatic booking or price.""",
        "benefits": [
            "Bobcat dimensions, weight, and condition captured",
            "Attachment details recorded for transport review",
            "Both pickup and destination access included",
            "Clear phone confirmation of timing and pricing",
        ],
        "process_steps": [
            {"title": "Describe the Bobcat", "description": "Share dimensions, weight, operational status, and attachments."},
            {"title": "Share both locations", "description": "Provide pickup and destination details and access notes."},
            {"title": "Dispatch review", "description": "We review the request and confirm availability and pricing by phone."},
            {"title": "Transportation coordinated", "description": "Once confirmed, the move is scheduled as agreed."},
        ],
    },
    "tractors": {
        "description": """Transporting a tractor requires accurate dimensions, weight, and loading information. Share the tractor's size, weight, operational status, and both locations so dispatch can review the request.

        Dispatch reviews the loading and access requirements before confirming equipment, availability, and pricing by phone. Transportation requests on this site are for loads up to 12,000 lb.

        Include any implements, attachments, or access limits in the transport details so the request can be reviewed accurately.""",
        "benefits": [
            "Tractor size and weight captured for review",
            "Operational status and loading details included",
            "Pickup and destination information collected together",
            "Personal confirmation of availability and pricing",
        ],
        "process_steps": [
            {"title": "Share tractor details", "description": "Provide dimensions, weight, operational status, and transport notes."},
            {"title": "Add pickup and destination", "description": "Tell us where the tractor is and where it needs to go."},
            {"title": "Dispatch review", "description": "We review loading access and confirm details with you by phone."},
            {"title": "Transportation arranged", "description": "Once confirmed, the tractor transportation is scheduled as agreed."},
        ],
    },
    "machinery": {
        "description": """Moving machinery requires clear dimensions, weight, and loading details. Tell us about the machine, its operating condition, any attachments, and both locations so dispatch can review the request.

        Dispatch reviews the transport requirements and site access before confirming availability, equipment, and pricing by phone. Transportation requests on this site are for loads up to 12,000 lb.

        If you do not know an exact measurement or weight, provide your best estimate and note that it is an estimate.""",
        "benefits": [
            "Machinery dimensions, weight, and condition captured",
            "Attachments and loading requirements recorded",
            "Pickup and destination details included for review",
            "Phone confirmation before the job is scheduled",
        ],
        "process_steps": [
            {"title": "Describe the machinery", "description": "Share dimensions, weight, operational status, and attachments."},
            {"title": "Share pickup and destination", "description": "Provide both locations and any access or loading notes."},
            {"title": "Dispatch reviews and confirms", "description": "We review the request and confirm availability, timing, and pricing by phone."},
            {"title": "Transportation coordinated", "description": "Once confirmed, the machinery move is scheduled as agreed."},
        ],
    },
    "stone-slabs": {
        "description": """Stone and slabs require careful transport planning, including dimensions, weight, packaging, and loading details. Share those details and both locations so dispatch can review the request.

        Dispatch reviews the load, packaging, and loading access before confirming availability and pricing by phone. Transportation requests on this site are for loads up to 12,000 lb.

        Describe the stone or slabs, quantity, and packaging in the cargo details so dispatch has the information needed to review the job.""",
        "benefits": [
            "Load dimensions, weight, and packaging captured",
            "Cargo description included for dispatch review",
            "Pickup and destination access collected",
            "Personal confirmation of availability and pricing",
        ],
        "process_steps": [
            {"title": "Describe the stone or slabs", "description": "Share dimensions, weight, quantity, packaging, and cargo details."},
            {"title": "Add pickup and destination", "description": "Tell us both locations and any loading or access considerations."},
            {"title": "Dispatch review", "description": "We review the request and confirm details and pricing by phone."},
            {"title": "Transportation arranged", "description": "Once confirmed, the transportation is scheduled as agreed."},
        ],
    },
    "box-sea-containers": {
        "description": """Box and sea containers up to 24 ft need accurate length, weight, cargo, and access details. Share the container type, length, weight, contents, and both locations so dispatch can review the request.

        Dispatch reviews the container details and loading access before confirming availability and pricing by phone. Containers longer than 24 ft are outside this service, and transportation requests on this site are for loads up to 12,000 lb.

        Include any loading equipment or placement requirements in the transport details. If the weight is an estimate, say so in the request.""",
        "benefits": [
            "Container length capped and reviewed for the 24 ft service limit",
            "Weight, type, and cargo details collected up front",
            "Pickup and destination access requirements captured",
            "Phone confirmation of availability and pricing",
        ],
        "process_steps": [
            {"title": "Describe the container", "description": "Share the type, length up to 24 ft, weight, cargo, and loading notes."},
            {"title": "Add pickup and destination", "description": "Provide both locations and any access or placement details."},
            {"title": "Dispatch review", "description": "We review the request and confirm availability and pricing by phone."},
            {"title": "Container transportation coordinated", "description": "Once confirmed, the container move is scheduled as agreed."},
        ],
    },
}

CATALOG_FAQS = {
    "fuel-delivery": [
        ("What fuel types can be requested?", "Choose the fuel type for your vehicle in the request. A dispatcher confirms the details by phone before any fuel delivery is arranged."),
        ("What if I am not sure how much fuel I need?", "Tell us what you know, such as whether you need enough to reach a nearby gas station. Dispatch will discuss the details with you by phone."),
    ],
    "tire-services": [
        ("What tire information helps dispatch?", "Tell us the tire issue, which tire is affected if known, the tire size if known, and whether a spare is available."),
        ("Can every flat tire be fixed at the roadside?", "Not necessarily. Dispatch reviews the tire issue, wheel condition, and location before confirming what can be done safely."),
    ],
    "battery-services": [
        ("What should I tell you about the battery?", "Describe what the vehicle is doing, such as whether it clicks, has no lights, or needs a boost. Include the vehicle and location details."),
        ("Is a battery replacement always available?", "Availability depends on the vehicle and the review of your request. A dispatcher confirms what can be arranged and the pricing by phone."),
    ],
    "lockouts": [
        ("What details do you need for a lockout?", "Tell us the vehicle type, the exact location, and where the keys are, along with any access notes."),
        ("Is a lockout request confirmed automatically?", "No. The request is reviewed by dispatch, and a dispatcher confirms availability, timing, and pricing by phone."),
    ],
    "car-medium-duty-towing-flatbed": [
        ("What vehicle details should I include?", "Share the vehicle type, make, model, condition, and any size, clearance, or loading constraints that apply."),
        ("Do I need a destination to submit a request?", "A destination is required for towing requests unless you select the destination-unknown option. Dispatch can discuss the destination with you."),
    ],
    "boats-jet-skis-towing": [
        ("What should I include about my boat or jet ski?", "Provide the watercraft type, length, approximate weight if known, and whether a trailer is included."),
        ("Do you need both pickup and destination?", "Yes. Provide both locations for towing requests, along with any access notes at the ramp, marina, or storage location."),
    ],
    "containers-cargo-utility-trailer-towing": [
        ("What load details are required?", "Tell us the load type, approximate dimensions, weight, and any cargo or loading constraints."),
        ("What if I do not know the exact weight?", "Provide your best estimate and note that it is an estimate. Dispatch may ask for more information before confirming the job."),
    ],
    "motorcycle-towing": [
        ("What motorcycle details should I share?", "Tell us the make, model, condition, and whether the motorcycle can roll. Add any damage or accessory details that affect loading."),
        ("How is the motorcycle loaded?", "The loading plan is reviewed by dispatch based on the motorcycle's condition and the pickup access. The operator confirms the approach before loading."),
    ],
    "forklift": [
        ("What forklift details do you need?", "Provide the dimensions, weight, operational status, attachments, and loading or access notes."),
        ("Is there a weight limit for transportation?", "Transportation services on this site are for loads up to 12,000 lb. Include the weight so dispatch can review the request."),
    ],
    "bobcat": [
        ("Can you transport a Bobcat with attachments?", "List the attachments in the request so dispatch can review the dimensions, weight, and loading requirements."),
        ("What locations do I need to provide?", "Provide both the pickup and destination locations, including any access or unloading details."),
    ],
    "tractors": [
        ("What details help with a tractor move?", "Share the tractor's dimensions, weight, operational status, and any loading or access constraints."),
        ("How is pricing handled?", "Pricing is confirmed by phone after dispatch reviews the request. The website does not generate an automatic quote."),
    ],
    "machinery": [
        ("What if I do not know the machinery weight?", "Provide your best estimate and note that it is an estimate. Dispatch may request additional details before confirming."),
        ("What is the transportation weight limit?", "Transportation services on this site are for loads up to 12,000 lb."),
    ],
    "stone-slabs": [
        ("What details should I include about the stone?", "Describe the stone or slabs, quantity, packaging, dimensions, and approximate weight."),
        ("Can you transport loose stone?", "Describe how the stone is packaged or bundled in the cargo details so dispatch can review the loading plan."),
    ],
    "box-sea-containers": [
        ("What container lengths can I request?", "This service covers box and sea containers up to 24 ft. Enter the container length in feet; longer containers are not accepted for this service."),
        ("What container details are required?", "Provide the container type, length, weight including cargo, cargo details, and pickup and destination locations."),
    ],
}

GENERAL_FAQS = [
    ("Is submitting the online request a confirmed booking?", "No. Submitting the request sends your details to dispatch for review. A request is only confirmed after a dispatcher speaks with you and confirms availability, timing, and pricing."),
    ("How do I contact SAM Services Group?", "Call 647-581-0088. Our address is 642 Sheppard Ave East, Toronto, ON M2K 1B9."),
    ("What information helps dispatch review my request?", "Select the service you need and provide the requested details, your contact information, pickup location, and destination where the service requires one."),
    ("How is pricing determined?", "Pricing depends on the service, equipment, location, access, and the details of the job. Dispatch explains the price by phone before the job is confirmed. The website does not generate automatic quotes or charge a card."),
    ("Can I request service for a business or fleet?", "Yes. Include the vehicle or equipment details, pickup and destination locations, and any access or site contact notes that apply."),
    ("What if I do not know the destination yet?", "For towing services that require a destination, select the destination-unknown option and tell us what you know. Dispatch can discuss the destination with you."),
    ("What if my vehicle or equipment is in an unsafe location?", "Contact emergency services or local authorities first if anyone is in danger or traffic safety is affected, and follow their directions."),
    ("Can I cancel a request?", "Contact SAM Services Group as soon as your plans change. Cancellation terms depend on the stage of the request and the agreed service terms."),
    ("What areas does SAM Services Group serve?", "Service areas are listed on this website. For time-sensitive requests, call 647-581-0088 to confirm availability for your location."),
    ("Does the website show business hours?", "Business hours are not published on this website yet. Call 647-581-0088 to confirm current availability."),
]
