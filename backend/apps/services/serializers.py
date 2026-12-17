from rest_framework import serializers

from .catalog import CATALOG_SLUG_SET
from .models import Service


def absolute_or_path(url, request):
    if not url:
        return None
    if url.startswith("http") or url.startswith("/"):
        if request and url.startswith("/media/"):
            return request.build_absolute_uri(url)
        return url
    return url


class ServiceListSerializer(serializers.ModelSerializer):
    hero_image = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = (
            "id",
            "title",
            "slug",
            "category",
            "summary",
            "icon",
            "hero_image",
            "featured",
        )

    def get_hero_image(self, obj):
        return absolute_or_path(obj.display_hero_image, self.context.get("request"))


class RelatedServiceSerializer(serializers.ModelSerializer):
    hero_image = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = ("id", "title", "slug", "summary", "icon", "hero_image")

    def get_hero_image(self, obj):
        return absolute_or_path(obj.display_hero_image, self.context.get("request"))


class ServiceDetailSerializer(serializers.ModelSerializer):
    hero_image = serializers.SerializerMethodField()
    related_services = serializers.SerializerMethodField()
    faqs = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = (
            "id",
            "title",
            "slug",
            "category",
            "summary",
            "description",
            "icon",
            "hero_image",
            "benefits",
            "process_steps",
            "price_note",
            "related_services",
            "faqs",
            "seo_title",
            "seo_description",
        )

    def get_hero_image(self, obj):
        return absolute_or_path(obj.display_hero_image, self.context.get("request"))

    def get_related_services(self, obj):
        related = list(
            obj.related_services.filter(
                is_active=True,
                is_legacy=False,
                slug__in=CATALOG_SLUG_SET,
            )[:4]
        )
        if not related:
            related = list(
                Service.objects.filter(
                    is_active=True,
                    is_legacy=False,
                    slug__in=CATALOG_SLUG_SET,
                )
                .exclude(pk=obj.pk)
                .order_by("sort_order")[:3]
            )
        return RelatedServiceSerializer(
            related, many=True, context=self.context
        ).data

    def get_faqs(self, obj):

        faqs = obj.faqs.filter(is_published=True).order_by("sort_order")[:8]
        return [
            {"id": str(faq.id), "question": faq.question, "answer": faq.answer}
            for faq in faqs
        ]
