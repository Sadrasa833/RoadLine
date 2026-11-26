from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    request_reference = serializers.CharField(
        source="request.reference", read_only=True, default=""
    )

    class Meta:
        model = Notification
        fields = (
            "id",
            "kind",
            "title",
            "message",
            "request",
            "request_reference",
            "recipient_email",
            "is_read",
            "is_sent",
            "created_at",
        )
        read_only_fields = fields
