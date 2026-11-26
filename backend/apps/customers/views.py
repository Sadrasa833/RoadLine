from rest_framework import viewsets

from apps.common.permissions import IsOperationsStaff

from .models import Customer
from .serializers import CustomerSerializer


class AdminCustomerViewSet(viewsets.ModelViewSet):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer
    permission_classes = [IsOperationsStaff]
    search_fields = ("name", "company", "email", "phone")
    ordering_fields = ("name", "created_at")
    ordering = ("-created_at",)
    http_method_names = ["get", "post", "patch", "head", "options"]
