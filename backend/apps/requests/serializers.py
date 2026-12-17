from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from apps.drivers.serializers import DriverSummarySerializer
from apps.fleet.serializers import PublicVehicleSerializer
from apps.services.catalog import (
    CATALOG_SLUG_SET,
    effective_category_key,
    effective_category_label,
    validate_request_details,
)
from apps.services.models import Service

from .models import Invoice, Quote, RequestStatusHistory, ServiceRequest
from .reference import mask_email, mask_name, mask_phone


def _active_catalog_services():
    return Service.objects.filter(
        is_active=True,
        is_legacy=False,
        slug__in=CATALOG_SLUG_SET,
    )


class PublicRequestCreateSerializer(serializers.Serializer):
    service_slug = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=_active_catalog_services(),
        source="service",
        error_messages={
            "does_not_exist": (
                "Choose a valid active service. Legacy services are retained for "
                "historical records only."
            )
        },
    )
    vehicle_type = serializers.ChoiceField(
        choices=ServiceRequest.VehicleType.choices,
        required=False,
        allow_blank=True,
    )
    vehicle_make = serializers.CharField(max_length=80, required=False, allow_blank=True)
    vehicle_model = serializers.CharField(
        max_length=80, required=False, allow_blank=True
    )
    vehicle_year = serializers.IntegerField(
        min_value=1900, max_value=2100, required=False, allow_null=True
    )
    vehicle_condition = serializers.ChoiceField(
        choices=ServiceRequest.VehicleCondition.choices,
        required=False,
        default=ServiceRequest.VehicleCondition.UNKNOWN,
    )
    vehicle_details = serializers.CharField(
        max_length=2000, required=False, allow_blank=True
    )
    service_details = serializers.DictField(required=False, default=dict)
    pickup_address = serializers.CharField(max_length=250)
    pickup_city = serializers.CharField(max_length=100)
    pickup_postal_code = serializers.CharField(
        max_length=20, required=False, allow_blank=True
    )
    pickup_latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    pickup_longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    destination_unknown = serializers.BooleanField(default=False)
    destination_address = serializers.CharField(
        max_length=250, required=False, allow_blank=True
    )
    destination_city = serializers.CharField(
        max_length=100, required=False, allow_blank=True
    )
    destination_postal_code = serializers.CharField(
        max_length=20, required=False, allow_blank=True
    )
    customer_name = serializers.CharField(max_length=160)
    customer_phone = serializers.CharField(max_length=32)
    customer_email = serializers.EmailField()
    customer_notes = serializers.CharField(
        max_length=2000, required=False, allow_blank=True
    )
    request_type = serializers.ChoiceField(
        choices=ServiceRequest.RequestType.choices,
        default=ServiceRequest.RequestType.IMMEDIATE,
    )
    scheduled_date = serializers.DateField(required=False, allow_null=True)
    scheduled_time_window = serializers.ChoiceField(
        choices=ServiceRequest.ScheduleWindow.choices,
        required=False,
        allow_blank=True,
    )
    consent = serializers.BooleanField()
    client_request_id = serializers.UUIDField(required=False, allow_null=True)
    source = serializers.CharField(max_length=80, required=False, default="website")
    company_website = serializers.CharField(
        required=False, allow_blank=True, write_only=True
    )

    def validate_customer_phone(self, value):
        value = value.strip()
        digits = "".join(character for character in value if character.isdigit())
        if len(digits) < 7:
            raise serializers.ValidationError("Enter a valid phone number.")
        return value

    def validate_customer_email(self, value):
        return value.strip().lower()

    def validate_vehicle_year(self, value):
        if value and (value < 1900 or value > timezone.now().year + 1):
            raise serializers.ValidationError("Enter a valid vehicle year.")
        return value

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError(
                "Please confirm that you agree to the privacy policy and to being "
                "contacted about this request."
            )
        return value

    def validate_company_website(self, value):
        if value:
            raise serializers.ValidationError("Submission rejected.")
        return value

    def validate(self, attrs):
        request_type = attrs.get("request_type", ServiceRequest.RequestType.IMMEDIATE)
        if request_type == ServiceRequest.RequestType.SCHEDULED:
            if not attrs.get("scheduled_date"):
                raise serializers.ValidationError(
                    {"scheduled_date": "Choose a preferred date for scheduled service."}
                )
            if attrs["scheduled_date"] < timezone.localdate():
                raise serializers.ValidationError(
                    {"scheduled_date": "The preferred date cannot be in the past."}
                )
            if not attrs.get("scheduled_time_window"):
                raise serializers.ValidationError(
                    {"scheduled_time_window": "Choose a preferred time window."}
                )

        service = attrs.get("service")
        if service is not None:
            cleaned_details, errors = validate_request_details(
                service.slug,
                details=attrs.get("service_details") or {},
                destination_address=attrs.get("destination_address", ""),
                destination_city=attrs.get("destination_city", ""),
                destination_unknown=attrs.get("destination_unknown", False),
                vehicle_type=attrs.get("vehicle_type", ""),
            )
            if errors:
                raise serializers.ValidationError(errors)
            attrs["service_details"] = cleaned_details
            if not attrs.get("vehicle_type"):
                attrs["vehicle_type"] = ServiceRequest.VehicleType.OTHER
        return attrs


class PublicRequestReceiptSerializer(serializers.ModelSerializer):
    service = serializers.CharField(source="service.title", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ServiceRequest
        fields = (
            "reference",
            "status",
            "status_display",
            "service",
            "vehicle_type",
            "pickup_city",
            "destination_city",
            "request_type",
            "scheduled_date",
            "scheduled_time_window",
            "created_at",
        )


class TrackingCodeVerifySerializer(serializers.Serializer):
    code = serializers.RegexField(
        r"^\d{6}$",
        error_messages={
            "invalid": "Enter the six-digit verification code from your email."
        },
    )


class PublicRequestTrackingSerializer(serializers.ModelSerializer):
    service = serializers.CharField(source="service.title", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.SerializerMethodField()
    customer_phone = serializers.SerializerMethodField()
    assigned_driver = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = (
            "reference",
            "status",
            "status_display",
            "service",
            "customer_name",
            "customer_email",
            "customer_phone",
            "vehicle_type",
            "pickup_city",
            "destination_city",
            "request_type",
            "scheduled_date",
            "scheduled_time_window",
            "assigned_driver",
            "created_at",
            "updated_at",
        )

    def get_customer_name(self, obj):
        return mask_name(obj.customer_name)

    def get_customer_email(self, obj):
        return mask_email(obj.customer_email)

    def get_customer_phone(self, obj):
        return mask_phone(obj.customer_phone)

    def get_assigned_driver(self, obj):
        if not obj.assigned_driver:
            return None
        return {"name": mask_name(obj.assigned_driver.full_name)}


class RequestStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = RequestStatusHistory
        fields = (
            "id",
            "from_status",
            "to_status",
            "note",
            "changed_by_name",
            "created_at",
        )

    def get_changed_by_name(self, obj):
        return obj.changed_by.display_name if obj.changed_by else "System"


class QuoteSerializer(serializers.ModelSerializer):
    created_by_name = serializers.CharField(
        source="created_by.display_name", read_only=True, default=""
    )

    class Meta:
        model = Quote
        fields = (
            "id",
            "version",
            "line_items",
            "amount",
            "currency",
            "valid_until",
            "status",
            "notes",
            "created_by_name",
            "created_at",
        )
        read_only_fields = ("id", "version", "created_by_name", "created_at")


class InvoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Invoice
        fields = (
            "id",
            "number",
            "subtotal",
            "tax",
            "total",
            "currency",
            "status",
            "issued_on",
            "due_on",
            "paid_on",
            "created_at",
        )


class AdminRequestListSerializer(serializers.ModelSerializer):
    service = serializers.CharField(source="service.title", read_only=True)
    service_category = serializers.SerializerMethodField()
    service_category_label = serializers.SerializerMethodField()
    service_is_legacy = serializers.SerializerMethodField()
    assigned_driver = serializers.CharField(
        source="assigned_driver.full_name", read_only=True, default=None
    )
    assigned_vehicle = serializers.CharField(
        source="assigned_vehicle.name", read_only=True, default=None
    )

    class Meta:
        model = ServiceRequest
        fields = (
            "id",
            "reference",
            "status",
            "priority",
            "service",
            "service_category",
            "service_category_label",
            "service_is_legacy",
            "request_type",
            "customer_name",
            "customer_phone",
            "customer_email",
            "pickup_city",
            "destination_city",
            "scheduled_date",
            "assigned_driver",
            "assigned_vehicle",
            "created_at",
            "updated_at",
        )

    def get_service_category(self, obj):
        return effective_category_key(obj.service)

    def get_service_category_label(self, obj):
        return effective_category_label(obj.service)

    def get_service_is_legacy(self, obj):
        return bool(
            obj.service
            and (
                obj.service.is_legacy
                or effective_category_key(obj.service) == "legacy"
            )
        )


class AdminRequestDetailSerializer(serializers.ModelSerializer):
    service = serializers.CharField(source="service.title", read_only=True)
    service_slug = serializers.CharField(source="service.slug", read_only=True)
    service_category = serializers.SerializerMethodField()
    service_category_label = serializers.SerializerMethodField()
    service_is_legacy = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    priority_display = serializers.CharField(
        source="get_priority_display", read_only=True
    )
    assigned_driver_detail = DriverSummarySerializer(
        source="assigned_driver", read_only=True
    )
    assigned_vehicle_detail = PublicVehicleSerializer(
        source="assigned_vehicle", read_only=True, context={"request": None}
    )
    timeline = RequestStatusHistorySerializer(
        source="status_history", many=True, read_only=True
    )
    quotes = QuoteSerializer(many=True, read_only=True)
    invoices = InvoiceSerializer(many=True, read_only=True)
    available_transitions = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = "__all__"
        read_only_fields = (
            "id",
            "reference",
            "created_at",
            "updated_at",
            "service",
            "service_slug",
            "service_category",
            "service_category_label",
            "service_is_legacy",
            "timeline",
            "quotes",
            "invoices",
            "available_transitions",
        )

    def get_available_transitions(self, obj):
        from .services import available_transitions

        labels = dict(ServiceRequest.Status.choices)
        return [
            {"value": status, "label": labels[status]}
            for status in available_transitions(obj)
        ]

    def get_service_category(self, obj):
        return effective_category_key(obj.service)

    def get_service_category_label(self, obj):
        return effective_category_label(obj.service)

    def get_service_is_legacy(self, obj):
        return bool(
            obj.service
            and (
                obj.service.is_legacy
                or effective_category_key(obj.service) == "legacy"
            )
        )


class AdminRequestUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceRequest
        fields = (
            "priority",
            "internal_notes",
            "estimated_price",
            "final_price",
            "customer_notes",
        )

    def validate_estimated_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Price cannot be negative.")
        return value

    def validate_final_price(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Price cannot be negative.")
        return value


class TransitionSerializer(serializers.Serializer):
    to_status = serializers.ChoiceField(choices=ServiceRequest.Status.choices)
    note = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    cancellation_reason = serializers.CharField(
        max_length=2000, required=False, allow_blank=True
    )


class AssignDriverSerializer(serializers.Serializer):
    driver_id = serializers.UUIDField()
    vehicle_id = serializers.UUIDField()
    note = serializers.CharField(max_length=1000, required=False, allow_blank=True)


class AdminQuoteCreateSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))
    currency = serializers.CharField(max_length=3, default="CAD")
    valid_until = serializers.DateField(required=False, allow_null=True)
    line_items = serializers.ListField(
        child=serializers.DictField(), required=False, default=list
    )
    notes = serializers.CharField(required=False, allow_blank=True)
    status = serializers.ChoiceField(
        choices=Quote.Status.choices, default=Quote.Status.DRAFT
    )
