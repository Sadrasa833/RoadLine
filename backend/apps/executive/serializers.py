from decimal import Decimal

from rest_framework import serializers

from apps.requests.models import ServiceRequest
from apps.services.catalog import effective_category_key, effective_category_label


class ExecutiveReportRowSerializer(serializers.ModelSerializer):
    service = serializers.CharField(source="service.title", read_only=True)
    category = serializers.SerializerMethodField()
    category_label = serializers.SerializerMethodField()
    paid_total = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    outstanding_total = serializers.DecimalField(
        max_digits=12, decimal_places=2, read_only=True
    )
    invoice_state = serializers.SerializerMethodField()

    class Meta:
        model = ServiceRequest
        fields = (
            "id",
            "reference",
            "created_at",
            "scheduled_date",
            "completed_at",
            "status",
            "service",
            "category",
            "category_label",
            "pickup_city",
            "final_price",
            "currency",
            "paid_total",
            "outstanding_total",
            "invoice_state",
        )

    def get_category(self, obj):
        return effective_category_key(obj.service)

    def get_category_label(self, obj):
        return effective_category_label(obj.service)

    def get_invoice_state(self, obj):
        paid = getattr(obj, "paid_total", Decimal("0.00")) or Decimal("0.00")
        outstanding = (
            getattr(obj, "outstanding_total", Decimal("0.00"))
            or Decimal("0.00")
        )
        if paid > 0 and outstanding > 0:
            return "partially_paid"
        if paid > 0:
            return "paid"
        if outstanding > 0:
            return "outstanding"
        return "unbilled"
