from django.contrib import admin

from .models import Driver


@admin.register(Driver)
class DriverAdmin(admin.ModelAdmin):
    list_display = (
        "full_name",
        "phone",
        "employment_status",
        "availability",
        "default_vehicle",
        "is_demo",
    )
    list_filter = ("employment_status", "availability", "is_demo")
    search_fields = ("full_name", "phone", "email", "licence_number")
    readonly_fields = ("id", "created_at", "updated_at")
    fieldsets = (
        ("Contact", {"fields": ("full_name", "phone", "email", "user")}),
        (
            "Credentials",
            {
                "fields": (
                    "licence_number",
                    "licence_class",
                    "licence_expiry",
                    "employment_status",
                )
            },
        ),
        ("Assignment", {"fields": ("availability", "default_vehicle")}),
        ("Notes", {"fields": ("notes", "is_demo")}),
        ("Metadata", {"fields": ("id", "created_at", "updated_at")}),
    )
