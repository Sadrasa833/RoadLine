from django.conf import settings
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from .models import Location, ServiceArea
from .serializers import PublicLocationSerializer, ServiceAreaSerializer


class PublicServiceAreaViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = ServiceAreaSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ("featured", "region")
    lookup_field = "slug"
    queryset = ServiceArea.objects.filter(is_active=True).order_by(
        "sort_order", "city"
    )

    def get_queryset(self):
        queryset = super().get_queryset()
        if not settings.DEMO_CONTENT_ENABLED:
            queryset = queryset.filter(is_sample=False)
        return queryset


class PublicLocationViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = PublicLocationSerializer
    lookup_field = "id"
    queryset = Location.objects.filter(is_public=True).order_by(
        "-is_primary", "name"
    )
