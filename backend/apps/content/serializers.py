from django.conf import settings
from rest_framework import serializers

from .models import CompanySettings, ContactMessage, Faq, Testimonial, WebsitePage


class CompanySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanySettings
        fields = (
            "company_name",
            "legal_name",
            "tagline",
            "description",
            "hero_eyebrow",
            "hero_title",
            "hero_highlight",
            "hero_subtitle",
            "hero_image_url",
            "primary_phone",
            "emergency_phone",
            "email",
            "city",
            "region",
            "service_region",
            "hours",
            "social_links",
            "demo_notice",
            "is_configured",
        )

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not settings.DEMO_CONTENT_ENABLED and not instance.is_configured:
            for field in ("primary_phone", "emergency_phone", "email", "demo_notice"):
                data[field] = ""
        return data


class FaqSerializer(serializers.ModelSerializer):
    service_slug = serializers.CharField(source="service.slug", read_only=True)

    class Meta:
        model = Faq
        fields = ("id", "question", "answer", "category", "service_slug", "sort_order")


class TestimonialSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source="service.title", read_only=True)

    class Meta:
        model = Testimonial
        fields = (
            "id",
            "author_name",
            "company",
            "city",
            "quote",
            "rating",
            "source_url",
            "is_sample",
            "service_name",
        )


class WebsitePageSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebsitePage
        fields = (
            "slug",
            "title",
            "subtitle",
            "body",
            "template",
            "seo_title",
            "seo_description",
            "last_reviewed_at",
            "updated_at",
        )


class ContactMessageSerializer(serializers.ModelSerializer):
    company_website = serializers.CharField(
        required=False, allow_blank=True, write_only=True
    )

    class Meta:
        model = ContactMessage
        fields = (
            "name",
            "email",
            "phone",
            "subject",
            "message",
            "source_page",
            "consent",
            "company_website",
        )

    def validate_consent(self, value):
        if not value:
            raise serializers.ValidationError(
                "Please confirm that we may contact you about this enquiry."
            )
        return value

    def validate_company_website(self, value):
        if value:
            raise serializers.ValidationError("Submission rejected.")
        return value
