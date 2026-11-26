from django.contrib import admin

from .models import Vehicle, VehicleCategory


@admin.register(VehicleCategory)
class VehicleCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "sort_order", "is_active")
    prepopulated_fields = {"slug": ("name",)}
    list_editable = ("sort_order", "is_active")


@admin.register(Vehicle)
class VehicleAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "unit_number",
        "category",
        "availability",
        "maintenance_status",
        "is_active",
        "is_featured",
    )
    list_filter = ("category", "availability", "is_active", "is_featured")
    search_fields = ("name", "unit_number", "plate_number")
    readonly_fields = ("id", "created_at", "updated_at")
    fieldsets = (
        ("Identity", {"fields": ("name", "unit_number", "category", "is_active")}),
        ("Public content", {"fields": ("description", "image_url", "image", "specs")}),
        (
            "Capability",
            {"fields": ("capacity_kg", "deck_length_m", "is_featured", "sort_order")},
        ),
        (
            "Operations",
            {
                "fields": (
                    "availability",
                    "maintenance_status",
                    "plate_number",
                )
            },
        ),
        ("Metadata", {"fields": ("id", "created_at", "updated_at")}),
    )
