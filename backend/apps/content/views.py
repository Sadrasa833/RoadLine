from django.conf import settings
from django.db.models import Q
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.notifications.models import Notification
from apps.notifications.tasks import send_contact_notification
from apps.services.catalog import CATALOG_SLUG_SET

from .models import CompanySettings, Faq, Testimonial, WebsitePage
from .serializers import (
    CompanySettingsSerializer,
    ContactMessageSerializer,
    FaqSerializer,
    TestimonialSerializer,
    WebsitePageSerializer,
)


class CompanySettingsView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = CompanySettingsSerializer

    def get_object(self):
        return CompanySettings.get_solo()


class PublicFaqViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = FaqSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ("category", "service__slug")
    lookup_field = "id"
    queryset = (
        Faq.objects.filter(is_published=True)
        .filter(
            Q(service__isnull=True)
            | Q(
                service__is_active=True,
                service__is_legacy=False,
                service__slug__in=CATALOG_SLUG_SET,
            )
        )
        .select_related("service")
    )


class PublicTestimonialViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [AllowAny]
    serializer_class = TestimonialSerializer
    lookup_field = "id"

    def get_queryset(self):
        queryset = Testimonial.objects.filter(is_published=True).select_related(
            "service"
        )
        if not settings.DEMO_CONTENT_ENABLED:
            queryset = queryset.filter(is_sample=False)
        return queryset


class PublicWebsitePageView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = WebsitePageSerializer
    lookup_field = "slug"
    queryset = WebsitePage.objects.filter(is_published=True)


class ContactCreateView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = ContactMessageSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "contact_create"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contact = serializer.save()
        Notification.objects.create(
            kind=Notification.Kind.CONTACT,
            title=f"New contact message: {contact.subject}",
            message=f"{contact.name} ({contact.email}) sent a contact message.",
            recipient_email="",
        )
        send_contact_notification.delay(str(contact.id))
        return Response(
            {
                "message": "Thank you. Your message has been received.",
                "id": str(contact.id),
            },
            status=status.HTTP_201_CREATED,
        )
