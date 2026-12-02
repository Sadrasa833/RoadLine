from django.conf import settings
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from apps.common.permissions import IsOperationsStaff

from .models import Vehicle, VehicleCategory
from .serializers import (
    AdminVehicleSerializer,
    PublicVehicleSerializer,
    VehicleCategorySerializer,
)


class PublicVehicleViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = PublicVehicleSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["category__slug", "is_featured"]
    lookup_field = "id"
    queryset = (
        Vehicle.objects.filter(is_active=True)
        .select_related("category")
        .order_by("sort_order", "name")
    )

    def get_queryset(self):
        queryset = super().get_queryset()
        if not settings.DEMO_CONTENT_ENABLED:
            queryset = queryset.exclude(is_demo=True)
        if self.request.query_params.get("featured") == "true":
            queryset = queryset.filter(is_featured=True)
        return queryset


class PublicVehicleCategoryViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = VehicleCategorySerializer
    lookup_field = "slug"
    queryset = VehicleCategory.objects.filter(is_active=True)


class AdminVehicleViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOperationsStaff]
    queryset = Vehicle.objects.select_related("category").all()
    serializer_class = AdminVehicleSerializer
    search_fields = ("name", "unit_number", "plate_number")
    filterset_fields = ("category", "availability", "is_active")
    ordering_fields = ("name", "created_at", "sort_order")
    http_method_names = ["get", "post", "patch", "head", "options"]


class AdminVehicleCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOperationsStaff]
    queryset = VehicleCategory.objects.all()
    serializer_class = VehicleCategorySerializer
    search_fields = ("name",)
    http_method_names = ["get", "post", "patch", "head", "options"]
