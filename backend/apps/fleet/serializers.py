from django.urls import reverse
from rest_framework import serializers

from .models import Vehicle, VehicleCategory


def _image_url(obj, request):
    image = obj.display_image
    if not image:
        return None
    if image.startswith("http") or image.startswith("/"):
        if request and image.startswith("/media/"):
            return request.build_absolute_uri(image)
        return image
    return image


class VehicleCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleCategory
        fields = ("id", "name", "slug", "description", "sort_order")


class PublicVehicleSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(read_only=True, slug_field="name")
    category_slug = serializers.CharField(source="category.slug", read_only=True)
    image = serializers.SerializerMethodField()

    class Meta:
        model = Vehicle
        fields = (
            "id",
            "name",
            "unit_number",
            "category",
            "category_slug",
            "description",
            "image",
            "capacity_kg",
            "deck_length_m",
            "specs",
            "availability",
            "is_featured",
        )

    def get_image(self, obj):
        return _image_url(obj, self.context.get("request"))


class AdminVehicleSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Vehicle
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at")
