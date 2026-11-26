from rest_framework import serializers

from .models import Driver


class AdminDriverSerializer(serializers.ModelSerializer):
    default_vehicle_name = serializers.CharField(
        source="default_vehicle.name", read_only=True
    )

    class Meta:
        model = Driver
        fields = "__all__"
        read_only_fields = ("id", "created_at", "updated_at")


class DriverSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Driver
        fields = (
            "id",
            "full_name",
            "phone",
            "availability",
            "employment_status",
        )
