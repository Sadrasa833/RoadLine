from django.contrib import admin

from .models import Service


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "category",
        "featured",
        "is_active",
        "is_legacy",
        "sort_order",
    )
    list_filter = ("category", "featured", "is_active", "is_legacy")
    search_fields = ("title", "summary", "description")
    prepopulated_fields = {"slug": ("title",)}
    filter_horizontal = ("related_services",)
    readonly_fields = ("id", "created_at", "updated_at")
    fieldsets = (
        ("Page identity", {"fields": ("title", "slug", "category", "icon")}),
        ("Content", {"fields": ("summary", "description", "price_note")}),
        (
            "Media",
            {
                "fields": ("hero_image_url", "hero_image"),
                "description": "A local path such as /images/service-flatbed.jpg or an absolute URL.",
            },
        ),
        ("Benefits and process", {"fields": ("benefits", "process_steps")}),
        ("Relationships", {"fields": ("related_services",)}),
        ("Publishing", {"fields": ("featured", "is_active", "is_legacy", "sort_order")}),
        ("SEO", {"fields": ("seo_title", "seo_description")}),
        ("Metadata", {"fields": ("id", "created_at", "updated_at")}),
    )
