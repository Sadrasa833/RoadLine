from rest_framework import serializers

from .models import Location, ServiceArea


class ServiceAreaSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceArea
        fields = (
            "id",
            "city",
            "region",
            "country",
            "slug",
            "description",
            "coverage_note",
            "latitude",
            "longitude",
            "featured",
            "is_sample",
        )


class PublicLocationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Location
        fields = (
            "id",
            "name",
            "address_line_1",
            "address_line_2",
            "city",
            "region",
            "postal_code",
            "country",
            "phone",
            "email",
            "hours",
            "latitude",
            "longitude",
            "is_primary",
        )
