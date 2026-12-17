from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.permissions import AllowAny

from .catalog import CATALOG_SLUG_SET
from .models import Service
from .serializers import ServiceDetailSerializer, ServiceListSerializer


class PublicServiceViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ("category", "featured")
    lookup_field = "slug"

    def get_queryset(self):
        queryset = Service.objects.filter(
            is_active=True,
            is_legacy=False,
            slug__in=CATALOG_SLUG_SET,
        )
        if self.action == "retrieve":
            queryset = queryset.prefetch_related(
                "related_services", "faqs"
            )
        return queryset.order_by("sort_order", "title")

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ServiceDetailSerializer
        return ServiceListSerializer
