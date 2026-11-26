from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets

from apps.common.permissions import IsOperationsStaff

from .models import Driver
from .serializers import AdminDriverSerializer


class AdminDriverViewSet(viewsets.ModelViewSet):
    permission_classes = [IsOperationsStaff]
    queryset = Driver.objects.select_related("default_vehicle").all()
    serializer_class = AdminDriverSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ("availability", "employment_status")
    search_fields = ("full_name", "phone", "email")
    ordering_fields = ("full_name", "created_at")
    http_method_names = ["get", "post", "patch", "head", "options"]
