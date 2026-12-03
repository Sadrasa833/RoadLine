from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import DefaultRouter

from apps.accounts import urls as auth_urls
from apps.content import urls as content_urls
from apps.content.views import PublicFaqViewSet, PublicTestimonialViewSet
from apps.customers.views import AdminCustomerViewSet
from apps.drivers.views import AdminDriverViewSet
from apps.executive import urls as executive_urls
from apps.fleet.views import (
    AdminVehicleCategoryViewSet,
    AdminVehicleViewSet,
    PublicVehicleCategoryViewSet,
    PublicVehicleViewSet,
)
from apps.locations.views import PublicLocationViewSet, PublicServiceAreaViewSet
from apps.requests.views import (
    AdminDashboardView,
    AdminNotificationViewSet,
    AdminRequestViewSet,
    PublicRequestTrackingCodeView,
    PublicRequestTrackingVerifyView,
    ServiceRequestCreateView,
)
from apps.services.views import PublicServiceViewSet

public_router = DefaultRouter()
public_router.register("services", PublicServiceViewSet, basename="service")
public_router.register(
    "fleet/categories", PublicVehicleCategoryViewSet, basename="fleet-category"
)
public_router.register("fleet", PublicVehicleViewSet, basename="vehicle")
public_router.register("service-areas", PublicServiceAreaViewSet, basename="service-area")
public_router.register("locations", PublicLocationViewSet, basename="location")
public_router.register("faqs", PublicFaqViewSet, basename="faq")
public_router.register("testimonials", PublicTestimonialViewSet, basename="testimonial")

admin_router = DefaultRouter()
admin_router.register("requests", AdminRequestViewSet, basename="admin-request")
admin_router.register("drivers", AdminDriverViewSet, basename="admin-driver")
admin_router.register("vehicles", AdminVehicleViewSet, basename="admin-vehicle")
admin_router.register(
    "vehicle-categories", AdminVehicleCategoryViewSet, basename="admin-vehicle-category"
)
admin_router.register("customers", AdminCustomerViewSet, basename="admin-customer")
admin_router.register(
    "notifications", AdminNotificationViewSet, basename="admin-notification"
)


def health_check(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:
        return JsonResponse(
            {"status": "unavailable", "database": "unavailable"}, status=503
        )
    return JsonResponse({"status": "ok", "database": "ok"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health_check, name="health"),
    path("api/v1/auth/", include(auth_urls)),
    path("api/v1/", include(content_urls)),
    path("api/v1/requests/", ServiceRequestCreateView.as_view(), name="request-create"),
    path(
        "api/v1/requests/<str:reference>/verification/",
        PublicRequestTrackingCodeView.as_view(),
        name="request-tracking-code",
    ),
    path(
        "api/v1/requests/<str:reference>/verify/",
        PublicRequestTrackingVerifyView.as_view(),
        name="request-tracking-verify",
    ),
    path("api/v1/", include(public_router.urls)),
    path("api/v1/admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("api/v1/admin/executive/", include(executive_urls)),
    path("api/v1/admin/", include(admin_router.urls)),
    path("api/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="api-schema"),
        name="api-docs",
    ),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
