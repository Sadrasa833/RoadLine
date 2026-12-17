from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from apps.common.models import BaseModel, TimeStampedModel, UUIDModel
from apps.requests.reference import generate_unique_reference


class ServiceRequest(BaseModel):
    class Status(models.TextChoices):
        NEW = "new", "New"
        PENDING_REVIEW = "pending_review", "Pending review"
        QUOTED = "quoted", "Quoted"
        CONFIRMED = "confirmed", "Confirmed"
        DRIVER_ASSIGNED = "driver_assigned", "Driver assigned"
        EN_ROUTE = "en_route", "En route"
        IN_PROGRESS = "in_progress", "In progress"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    class RequestType(models.TextChoices):
        IMMEDIATE = "immediate", "Emergency / immediate"
        SCHEDULED = "scheduled", "Scheduled"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        NORMAL = "normal", "Normal"
        HIGH = "high", "High"
        URGENT = "urgent", "Urgent"

    class VehicleType(models.TextChoices):
        CAR = "car", "Car"
        SUV = "suv", "SUV / crossover"
        PICKUP = "pickup", "Pickup truck"
        VAN = "van", "Van"
        MOTORCYCLE = "motorcycle", "Motorcycle"
        RV = "rv", "RV / motorhome"
        COMMERCIAL_TRUCK = "commercial_truck", "Commercial truck"
        HEAVY_EQUIPMENT = "heavy_equipment", "Heavy equipment"
        OTHER = "other", "Other"

    class VehicleCondition(models.TextChoices):
        RUNNING = "running", "Running and drivable"
        NOT_RUNNING = "not_running", "Not running"
        ACCIDENT = "accident", "Accident damage"
        UNKNOWN = "unknown", "Unknown / needs assessment"

    class ScheduleWindow(models.TextChoices):
        MORNING = "morning", "Morning (8 a.m. - 12 p.m.)"
        AFTERNOON = "afternoon", "Afternoon (12 p.m. - 4 p.m.)"
        EVENING = "evening", "Evening (4 p.m. - 8 p.m.)"
        FLEXIBLE = "flexible", "Flexible"

    reference = models.CharField(max_length=32, unique=True, db_index=True, editable=False)
    service = models.ForeignKey(
        "services.Service", on_delete=models.PROTECT, related_name="service_requests"
    )
    customer = models.ForeignKey(
        "customers.Customer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="service_requests",
    )
    assigned_driver = models.ForeignKey(
        "drivers.Driver",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_requests",
    )
    assigned_vehicle = models.ForeignKey(
        "fleet.Vehicle",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_requests",
    )
    client_request_id = models.UUIDField(
        null=True,
        blank=True,
        unique=True,
        help_text="Idempotency token supplied by the request form.",
    )
    status = models.CharField(
        max_length=30, choices=Status.choices, default=Status.NEW, db_index=True
    )
    priority = models.CharField(
        max_length=20, choices=Priority.choices, default=Priority.NORMAL, db_index=True
    )
    request_type = models.CharField(
        max_length=20, choices=RequestType.choices, default=RequestType.IMMEDIATE
    )
    scheduled_date = models.DateField(null=True, blank=True, db_index=True)
    scheduled_time_window = models.CharField(
        max_length=20, choices=ScheduleWindow.choices, blank=True
    )
    vehicle_type = models.CharField(max_length=30, choices=VehicleType.choices)
    vehicle_make = models.CharField(max_length=80, blank=True)
    vehicle_model = models.CharField(max_length=80, blank=True)
    vehicle_year = models.PositiveSmallIntegerField(null=True, blank=True)
    vehicle_condition = models.CharField(
        max_length=30,
        choices=VehicleCondition.choices,
        default=VehicleCondition.UNKNOWN,
    )
    vehicle_details = models.TextField(blank=True)
    service_details = models.JSONField(
        default=dict,
        blank=True,
        help_text="Conditional fields specific to the selected service.",
    )
    pickup_address = models.CharField(max_length=250)
    pickup_city = models.CharField(max_length=100)
    pickup_postal_code = models.CharField(max_length=20, blank=True)
    pickup_latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    pickup_longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    destination_unknown = models.BooleanField(default=False)
    destination_address = models.CharField(max_length=250, blank=True)
    destination_city = models.CharField(max_length=100, blank=True)
    destination_postal_code = models.CharField(max_length=20, blank=True)
    customer_name = models.CharField(max_length=160)
    customer_phone = models.CharField(max_length=32, db_index=True)
    customer_email = models.EmailField(db_index=True)
    customer_notes = models.TextField(blank=True)
    internal_notes = models.TextField(blank=True)
    consent = models.BooleanField(default=False)
    consent_policy_version = models.CharField(max_length=40, blank=True)
    source = models.CharField(max_length=80, default="website")
    estimated_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    final_price = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    currency = models.CharField(max_length=3, default="CAD")
    completed_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancellation_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "created_at"]),
            models.Index(fields=["scheduled_date", "status"]),
            models.Index(fields=["customer_email", "created_at"]),
            models.Index(fields=["customer_phone"]),
        ]

    def __str__(self):
        return f"{self.reference} - {self.customer_name}"

    def save(self, *args, **kwargs):
        if not self.reference:
            self.reference = generate_unique_reference(self.__class__)
        super().save(*args, **kwargs)

    def clean(self):
        errors = {}
        if self.request_type == self.RequestType.SCHEDULED:
            if not self.scheduled_date:
                errors["scheduled_date"] = "Choose a scheduled date."
            elif self.scheduled_date < timezone.localdate():
                errors["scheduled_date"] = "The scheduled date cannot be in the past."
        if not self.consent:
            errors["consent"] = "Consent is required to submit a service request."
        if self.vehicle_type and self.vehicle_type not in dict(
            self.VehicleType.choices
        ):
            errors["vehicle_type"] = "Choose a valid vehicle type."
        if self.vehicle_year and (
            self.vehicle_year < 1900 or self.vehicle_year > timezone.now().year + 1
        ):
            errors["vehicle_year"] = "Enter a valid vehicle year."

        if self.service_id:
            from apps.services.catalog import get_catalog_service, validate_request_details

            if get_catalog_service(self.service.slug) is not None:
                cleaned, conditional_errors = validate_request_details(
                    self.service.slug,
                    details=self.service_details,
                    destination_address=self.destination_address,
                    destination_city=self.destination_city,
                    destination_unknown=self.destination_unknown,
                    vehicle_type=self.vehicle_type,
                )
                if conditional_errors:
                    errors.update(conditional_errors)
                elif cleaned != (self.service_details or {}):
                    # Do not silently mutate stored payloads during validation;
                    # the serializer persists cleaned data and admin edits keep
                    # history.
                    self.service_details = cleaned
        if errors:
            raise ValidationError(errors)

    @property
    def display_status(self):
        return self.get_status_display()


class TrackingVerification(UUIDModel, TimeStampedModel):
    """Short-lived, hashed verification code for public request tracking."""

    request = models.ForeignKey(
        ServiceRequest,
        on_delete=models.CASCADE,
        related_name="tracking_verifications",
    )
    code_hash = models.CharField(max_length=128)
    expires_at = models.DateTimeField(db_index=True)
    attempts = models.PositiveSmallIntegerField(default=0)
    consumed_at = models.DateTimeField(null=True, blank=True)
    requested_ip = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["request", "created_at"]),
            models.Index(fields=["expires_at"]),
        ]

    def __str__(self):
        return f"Verification for {self.request.reference}"


class RequestStatusHistory(UUIDModel, TimeStampedModel):
    request = models.ForeignKey(
        ServiceRequest, on_delete=models.CASCADE, related_name="status_history"
    )
    from_status = models.CharField(max_length=30, blank=True)
    to_status = models.CharField(max_length=30, choices=ServiceRequest.Status.choices)
    note = models.TextField(blank=True)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="request_status_changes",
    )

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["request", "created_at"])]
        verbose_name_plural = "request status history"

    def __str__(self):
        return f"{self.request.reference}: {self.from_status} -> {self.to_status}"


class Quote(BaseModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SENT = "sent", "Sent"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"
        EXPIRED = "expired", "Expired"

    request = models.ForeignKey(
        ServiceRequest, on_delete=models.CASCADE, related_name="quotes"
    )
    version = models.PositiveIntegerField(default=1)
    line_items = models.JSONField(default=list, blank=True)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="CAD")
    valid_until = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_quotes",
    )

    class Meta:
        ordering = ["-version", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["request", "version"], name="unique_quote_version"
            )
        ]
        indexes = [models.Index(fields=["request", "status"])]

    def __str__(self):
        return f"{self.request.reference} quote v{self.version}"


class Invoice(BaseModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ISSUED = "issued", "Issued"
        PAID = "paid", "Paid"
        VOID = "void", "Void"

    number = models.CharField(max_length=40, unique=True)
    request = models.ForeignKey(
        ServiceRequest, on_delete=models.PROTECT, related_name="invoices"
    )
    billing_name = models.CharField(max_length=160)
    billing_email = models.EmailField()
    billing_address = models.TextField(blank=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    tax = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    total = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    currency = models.CharField(max_length=3, default="CAD")
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    issued_on = models.DateField(null=True, blank=True)
    due_on = models.DateField(null=True, blank=True)
    paid_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    external_provider_id = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["request", "status"]),
            models.Index(fields=["status", "paid_on"]),
            models.Index(fields=["status", "issued_on"]),
        ]

    def __str__(self):
        return self.number
