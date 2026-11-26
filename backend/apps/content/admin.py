from django.contrib import admin

from .models import CompanySettings, ContactMessage, Faq, Testimonial, WebsitePage


@admin.register(CompanySettings)
class CompanySettingsAdmin(admin.ModelAdmin):
    list_display = ("company_name", "primary_phone", "email", "is_configured")
    fieldsets = (
        ("Company", {"fields": ("company_name", "legal_name", "tagline", "description")}),
        (
            "Homepage hero",
            {
                "fields": (
                    "hero_eyebrow",
                    "hero_title",
                    "hero_highlight",
                    "hero_subtitle",
                    "hero_image_url",
                )
            },
        ),
        (
            "Contact",
            {
                "fields": (
                    "primary_phone",
                    "emergency_phone",
                    "email",
                    "city",
                    "region",
                    "service_region",
                    "hours",
                    "social_links",
                )
            },
        ),
        (
            "Operations",
            {
                "fields": (
                    "notification_emails",
                    "request_prefix",
                    "demo_notice",
                    "is_configured",
                )
            },
        ),
    )

    def has_add_permission(self, request):
        return not CompanySettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(WebsitePage)
class WebsitePageAdmin(admin.ModelAdmin):
    list_display = ("title", "slug", "template", "is_published", "updated_at")
    list_filter = ("template", "is_published")
    search_fields = ("title", "slug", "body")
    prepopulated_fields = {"slug": ("title",)}
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(Faq)
class FaqAdmin(admin.ModelAdmin):
    list_display = ("question", "category", "service", "sort_order", "is_published")
    list_filter = ("category", "is_published", "service")
    list_editable = ("sort_order", "is_published")
    search_fields = ("question", "answer")
    autocomplete_fields = ("service",)


@admin.register(Testimonial)
class TestimonialAdmin(admin.ModelAdmin):
    list_display = (
        "author_name",
        "city",
        "rating",
        "customer_type",
        "is_sample",
        "is_published",
    )
    list_filter = ("is_published", "is_sample", "rating")
    search_fields = ("author_name", "company", "quote")
    actions = ("publish_testimonials",)

    @admin.display(description="Type")
    def customer_type(self, obj):
        return "Sample / illustrative" if obj.is_sample else "Verified consent"

    @admin.action(description="Publish selected testimonials")
    def publish_testimonials(self, request, queryset):
        for testimonial in queryset:
            if not testimonial.is_sample and not testimonial.consent_confirmed:
                self.message_user(
                    request,
                    f'"{testimonial}" was skipped: consent is not confirmed.',
                    level="warning",
                )
                continue
            testimonial.is_published = True
            testimonial.save(update_fields=["is_published", "updated_at"])
        self.message_user(request, "Selected testimonials have been published.")


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ("name", "subject", "email", "is_read", "is_spam", "created_at")
    list_filter = ("is_read", "is_spam", "created_at")
    search_fields = ("name", "email", "phone", "subject", "message")
    readonly_fields = ("id", "created_at", "updated_at")
