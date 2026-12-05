from rest_framework import serializers

from .models import Customer
from .normalization import normalize_email, normalize_phone


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = (
            "id",
            "name",
            "company",
            "email",
            "phone",
            "alternate_phone",
            "notes",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")

    def validate_email(self, value):
        return normalize_email(value)

    def validate_phone(self, value):
        return value.strip()

    def validate(self, attrs):
        email = attrs.get(
            "email", self.instance.email if self.instance else ""
        )
        phone = attrs.get(
            "phone", self.instance.phone if self.instance else ""
        )
        if not email or not phone:
            return attrs
        duplicates = Customer.objects.filter(
            normalized_email=normalize_email(email),
            normalized_phone=normalize_phone(phone),
        )
        if self.instance is not None:
            duplicates = duplicates.exclude(pk=self.instance.pk)
        if duplicates.exists():
            raise serializers.ValidationError(
                {
                    "email": (
                        "A customer with this email and phone number already "
                        "exists."
                    )
                }
            )
        return attrs
