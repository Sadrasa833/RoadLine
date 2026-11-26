from django.contrib import admin

from .models import Location, ServiceArea


@admin.register(ServiceArea)
class ServiceAreaAdmin(admin.ModelAdmin):
    list_display = (
        "city",
        "region",
        "featured",
        "is_active",
        "is_sample",
        "sort_order",
    )
    list_filter = ("region", "featured", "is_active", "is_sample")
    search_fields = ("city", "region", "description")
    prepopulated_fields = {"slug": ("city", "region")}
    readonly_fields = ("id", "created_at", "updated_at")
    fieldsets = (
        ("Coverage", {"fields": ("city", "region", "country", "slug")}),
        ("Local content", {"fields": ("description", "coverage_note")}),
        ("Map", {"fields": ("latitude", "longitude")}),
        (
            "Publishing",
            {
                "fields": ("featured", "is_active", "is_sample", "sort_order"),
                "description": (
                    "Only publish cities the company has confirmed it serves. Sample "
                    "records are clearly labelled on the frontend."
                ),
            },
        ),
        ("Metadata", {"fields": ("id", "created_at", "updated_at")}),
    )


@admin.register(Location)
class LocationAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "city",
        "region",
        "phone",
        "is_primary",
        "is_public",
        "is_sample",
    )
    list_filter = ("is_primary", "is_public", "is_sample", "region")
    search_fields = ("name", "city", "postal_code")
    readonly_fields = ("id", "created_at", "updated_at")
