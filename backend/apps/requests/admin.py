from django.contrib import admin

from .models import Invoice, Quote, RequestStatusHistory, ServiceRequest


class RequestStatusHistoryInline(admin.TabularInline):
    model = RequestStatusHistory
    extra = 0
    can_delete = False
    readonly_fields = (
        "from_status",
        "to_status",
        "note",
        "changed_by",
        "created_at",
    )

    def has_add_permission(self, request, obj=None):
        return False


class QuoteInline(admin.TabularInline):
    model = Quote
    extra = 0
    fields = ("version", "amount", "currency", "status", "valid_until", "created_at")
    readonly_fields = ("version", "created_at")


@admin.register(ServiceRequest)
class ServiceRequestAdmin(admin.ModelAdmin):
    list_display = (
        "reference",
        "customer_name",
        "service",
        "status",
        "priority",
        "scheduled_date",
        "created_at",
    )
    list_filter = (
        "status",
        "priority",
        "request_type",
        "service",
        "created_at",
    )
    search_fields = (
        "reference",
        "customer_name",
        "customer_phone",
        "customer_email",
        "pickup_address",
        "destination_address",
    )
    readonly_fields = (
        "id",
        "reference",
        "created_at",
        "updated_at",
        "completed_at",
        "cancelled_at",
    )
    autocomplete_fields = ("service", "customer", "assigned_driver", "assigned_vehicle")
    inlines = [RequestStatusHistoryInline, QuoteInline]
    date_hierarchy = "created_at"
    fieldsets = (
        (
            "Request",
            {
                "fields": (
                    "reference",
                    "service",
                    "status",
                    "priority",
                    "request_type",
                    "customer",
                    "source",
                )
            },
        ),
        (
            "Vehicle",
            {
                "fields": (
                    "vehicle_type",
                    "vehicle_make",
                    "vehicle_model",
                    "vehicle_year",
                    "vehicle_condition",
                    "vehicle_details",
                )
            },
        ),
        (
            "Pickup & destination",
            {
                "fields": (
                    "pickup_address",
                    "pickup_city",
                    "pickup_postal_code",
                    "destination_unknown",
                    "destination_address",
                    "destination_city",
                    "destination_postal_code",
                )
            },
        ),
        (
            "Customer & schedule",
            {
                "fields": (
                    "customer_name",
                    "customer_phone",
                    "customer_email",
                    "customer_notes",
                    "scheduled_date",
                    "scheduled_time_window",
                )
            },
        ),
        (
            "Assignment",
            {"fields": ("assigned_driver", "assigned_vehicle", "internal_notes")},
        ),
        (
            "Commercial",
            {
                "fields": (
                    "estimated_price",
                    "final_price",
                    "currency",
                    "cancellation_reason",
                )
            },
        ),
        (
            "Metadata",
            {
                "fields": (
                    "id",
                    "consent",
                    "consent_policy_version",
                    "created_at",
                    "updated_at",
                    "completed_at",
                    "cancelled_at",
                )
            },
        ),
    )

    def has_add_permission(self, request):
        return False

    def get_readonly_fields(self, request, obj=None):
        readonly = list(super().get_readonly_fields(request, obj))
        if obj and obj.status in {
            ServiceRequest.Status.COMPLETED,
            ServiceRequest.Status.CANCELLED,
        }:
            readonly.extend(
                [
                    "service",
                    "status",
                    "assigned_driver",
                    "assigned_vehicle",
                ]
            )
        return readonly


@admin.register(Quote)
class QuoteAdmin(admin.ModelAdmin):
    list_display = ("request", "version", "amount", "currency", "status", "created_at")
    list_filter = ("status", "currency")
    search_fields = ("request__reference", "request__customer_name")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(Invoice)
class InvoiceAdmin(admin.ModelAdmin):
    list_display = ("number", "request", "total", "currency", "status", "issued_on")
    list_filter = ("status", "currency")
    search_fields = ("number", "request__reference", "billing_name", "billing_email")
    readonly_fields = ("id", "created_at", "updated_at")
