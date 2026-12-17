import logging

from django.db import IntegrityError, transaction
from django.db.models import Count
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.common.permissions import IsOperationsStaff
from apps.common.throttling import (
    TrackingOtpReferenceThrottle,
    TrackingVerifyReferenceThrottle,
)
from apps.customers.services import get_or_create_customer
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle
from apps.notifications.models import Notification
from apps.notifications.serializers import NotificationSerializer
from apps.notifications.tasks import send_tracking_verification_email

from .models import Quote, ServiceRequest
from .serializers import (
    AdminQuoteCreateSerializer,
    AdminRequestDetailSerializer,
    AdminRequestListSerializer,
    AdminRequestUpdateSerializer,
    AssignDriverSerializer,
    PublicRequestCreateSerializer,
    PublicRequestReceiptSerializer,
    PublicRequestTrackingSerializer,
    QuoteSerializer,
    RequestStatusHistorySerializer,
    TrackingCodeVerifySerializer,
    TransitionSerializer,
)
from .services import assign_driver_and_vehicle, create_service_request, transition_request
from .tracking import (
    GENERIC_CODE_MESSAGE,
    GENERIC_VERIFY_MESSAGE,
    invalidate_tracking_code,
    issue_tracking_code,
    verify_tracking_code,
)

logger = logging.getLogger(__name__)


class ServiceRequestCreateView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "request_create"

    def post(self, request):
        serializer = PublicRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        client_request_id = serializer.validated_data.get("client_request_id")
        if client_request_id:
            existing = ServiceRequest.objects.filter(
                client_request_id=client_request_id
            ).first()
            if existing:
                return Response(
                    {
                        "message": (
                            "This request was already received. Keep your reference "
                            "number for updates."
                        ),
                        "duplicate": True,
                        "request": PublicRequestReceiptSerializer(existing).data,
                    },
                    status=status.HTTP_200_OK,
                )

        validated_data = dict(serializer.validated_data)
        service = validated_data.pop("service")
        validated_data.pop("company_website", None)
        validated_data["source"] = "website"
        validated_data.setdefault("consent_policy_version", "2026-01")
        validated_data["customer_email"] = validated_data[
            "customer_email"
        ].strip().lower()
        validated_data["customer_phone"] = validated_data[
            "customer_phone"
        ].strip()
        validated_data["priority"] = (
            ServiceRequest.Priority.HIGH
            if validated_data.get("request_type") == ServiceRequest.RequestType.IMMEDIATE
            else ServiceRequest.Priority.NORMAL
        )
        if validated_data.get("request_type") == ServiceRequest.RequestType.IMMEDIATE:
            validated_data["scheduled_date"] = None
            validated_data["scheduled_time_window"] = ""

        try:
            with transaction.atomic():
                customer, _ = get_or_create_customer(
                    name=validated_data["customer_name"],
                    email=validated_data["customer_email"],
                    phone=validated_data["customer_phone"],
                )
                request_obj = create_service_request(
                    service=service,
                    validated_data=validated_data,
                    customer=customer,
                )
        except IntegrityError:
            # Only the idempotency token justifies converting an IntegrityError
            # into a replay response. Any other constraint failure is a real
            # server error and must surface instead of pretending success.
            if client_request_id:
                existing = ServiceRequest.objects.filter(
                    client_request_id=client_request_id
                ).first()
                if existing:
                    return Response(
                        {
                            "message": "This request was already received.",
                            "duplicate": True,
                            "request": PublicRequestReceiptSerializer(existing).data,
                        },
                        status=status.HTTP_200_OK,
                    )
            raise

        return Response(
            {
                "message": (
                    "Your request has been received. This is not yet a confirmed "
                    "booking - dispatch will contact you to confirm availability, "
                    "details, and pricing."
                ),
                "request": PublicRequestReceiptSerializer(request_obj).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PublicRequestTrackingCodeView(APIView):
    """Email a short-lived verification code without revealing whether it exists."""

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle, TrackingOtpReferenceThrottle]
    throttle_scope = "tracking_otp_request"

    def post(self, request, reference):
        request_obj = ServiceRequest.objects.filter(
            reference__iexact=reference.strip()
        ).first()
        if request_obj is not None and request_obj.customer_email:
            verification, code = issue_tracking_code(
                request_obj,
                requested_ip=request.META.get("REMOTE_ADDR"),
            )
            try:
                send_tracking_verification_email.delay(
                    str(request_obj.pk), code, str(verification.pk)
                )
            except Exception:
                invalidate_tracking_code(verification)
                logger.exception(
                    "Unable to queue tracking verification email for %s",
                    request_obj.pk,
                )
        return Response({"message": GENERIC_CODE_MESSAGE}, status=202)


class PublicRequestTrackingVerifyView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle, TrackingVerifyReferenceThrottle]
    throttle_scope = "tracking_verify"

    def post(self, request, reference):
        serializer = TrackingCodeVerifySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_obj = (
            ServiceRequest.objects.select_related("service", "assigned_driver")
            .filter(reference__iexact=reference.strip())
            .first()
        )
        if request_obj is None or not verify_tracking_code(
            request_obj, serializer.validated_data["code"]
        ):
            return Response(
                {
                    "error": {
                        "code": "VERIFICATION_FAILED",
                        "message": GENERIC_VERIFY_MESSAGE,
                        "details": None,
                    }
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(PublicRequestTrackingSerializer(request_obj).data)


class AdminDashboardView(APIView):
    permission_classes = [IsOperationsStaff]

    def get(self, request):
        today = timezone.localdate()
        status_counts = {choice[0]: 0 for choice in ServiceRequest.Status.choices}
        grouped = (
            ServiceRequest.objects.values("status")
            .annotate(total=Count("id"))
            .order_by()
        )
        for row in grouped:
            status_counts[row["status"]] = row["total"]

        active_statuses = [
            ServiceRequest.Status.CONFIRMED,
            ServiceRequest.Status.DRIVER_ASSIGNED,
            ServiceRequest.Status.EN_ROUTE,
            ServiceRequest.Status.IN_PROGRESS,
        ]
        recent = ServiceRequest.objects.select_related("service").order_by(
            "-created_at"
        )[:6]
        unread_notifications = Notification.objects.filter(is_read=False).count()
        recent_notifications = Notification.objects.order_by("-created_at")[:5]
        return Response(
            {
                "generated_at": timezone.now(),
                "totals": {
                    "all": ServiceRequest.objects.count(),
                    "new": status_counts[ServiceRequest.Status.NEW],
                    "pending": status_counts[ServiceRequest.Status.PENDING_REVIEW],
                    "confirmed": status_counts[ServiceRequest.Status.CONFIRMED],
                    "active": ServiceRequest.objects.filter(
                        status__in=active_statuses
                    ).count(),
                    "completed": status_counts[ServiceRequest.Status.COMPLETED],
                    "cancelled": status_counts[ServiceRequest.Status.CANCELLED],
                },
                "status_counts": status_counts,
                "today": {
                    "scheduled": ServiceRequest.objects.filter(
                        scheduled_date=today
                    ).count(),
                    "new": ServiceRequest.objects.filter(created_at__date=today).count(),
                },
                "unread_notifications": unread_notifications,
                "recent_requests": AdminRequestListSerializer(recent, many=True).data,
                "recent_notifications": NotificationSerializer(
                    recent_notifications, many=True
                ).data,
            }
        )


class AdminRequestViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsOperationsStaff]
    queryset = (
        ServiceRequest.objects.select_related(
            "service", "assigned_driver", "assigned_vehicle", "customer"
        )
        .prefetch_related("status_history__changed_by", "quotes", "invoices")
        .all()
    )
    search_fields = (
        "reference",
        "customer_name",
        "customer_phone",
        "customer_email",
        "pickup_address",
        "destination_address",
    )
    filterset_fields = {
        "status": ["exact"],
        "priority": ["exact"],
        "request_type": ["exact"],
        "service__slug": ["exact"],
        "service__category": ["exact"],
        "service__is_legacy": ["exact"],
        "assigned_driver": ["exact"],
    }
    ordering_fields = ("created_at", "scheduled_date", "reference", "status")
    ordering = ("-created_at",)
    http_method_names = ["get", "patch", "post", "head", "options"]

    def get_serializer_class(self):
        if self.action in {"update", "partial_update"}:
            return AdminRequestUpdateSerializer
        if self.action == "retrieve":
            return AdminRequestDetailSerializer
        return AdminRequestListSerializer

    @action(detail=True, methods=["post"], url_path="transition")
    def transition(self, request, pk=None):
        request_obj = self.get_object()
        serializer = TransitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated, _ = transition_request(
            request_obj,
            serializer.validated_data["to_status"],
            actor=request.user,
            note=serializer.validated_data.get("note", ""),
            cancellation_reason=serializer.validated_data.get(
                "cancellation_reason", ""
            ),
        )
        return Response(AdminRequestDetailSerializer(updated).data)

    @action(detail=True, methods=["post"], url_path="assign-driver")
    def assign_driver(self, request, pk=None):
        request_obj = self.get_object()
        serializer = AssignDriverSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            driver = Driver.objects.get(pk=serializer.validated_data["driver_id"])
        except Driver.DoesNotExist:
            raise ValidationError({"driver_id": "Driver not found."})
        try:
            vehicle = Vehicle.objects.get(pk=serializer.validated_data["vehicle_id"])
        except Vehicle.DoesNotExist:
            raise ValidationError({"vehicle_id": "Vehicle not found."})
        updated = assign_driver_and_vehicle(
            request_obj,
            driver=driver,
            vehicle=vehicle,
            actor=request.user,
            note=serializer.validated_data.get("note", ""),
        )
        return Response(AdminRequestDetailSerializer(updated).data)

    @action(detail=True, methods=["get"], url_path="timeline")
    def timeline(self, request, pk=None):
        request_obj = self.get_object()
        return Response(
            {
                "timeline": RequestStatusHistorySerializer(
                    request_obj.status_history.select_related("changed_by").all(),
                    many=True,
                ).data,
                "notifications": NotificationSerializer(
                    request_obj.notifications.all(), many=True
                ).data,
            }
        )

    @action(detail=True, methods=["post"], url_path="quotes")
    def add_quote(self, request, pk=None):
        request_obj = self.get_object()
        serializer = AdminQuoteCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            request_obj = ServiceRequest.objects.select_for_update().get(
                pk=request_obj.pk
            )
            latest = (
                request_obj.quotes.order_by("-version").values_list("version", flat=True).first()
                or 0
            )
            quote = Quote.objects.create(
                request=request_obj,
                version=latest + 1,
                created_by=request.user,
                **serializer.validated_data,
            )
            Notification.objects.create(
                kind=Notification.Kind.REQUEST_STATUS,
                title=f"Quote prepared for {request_obj.reference}",
                message=f"A ${quote.amount} {quote.currency} quote is ready to review.",
                request=request_obj,
            )
        return Response(QuoteSerializer(quote).data, status=status.HTTP_201_CREATED)


class AdminNotificationViewSet(
    mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet
):
    permission_classes = [IsOperationsStaff]
    serializer_class = NotificationSerializer
    queryset = Notification.objects.all()
    filterset_fields = ("kind", "is_read")
    ordering_fields = ("created_at",)
    ordering = ("-created_at",)

    @action(detail=True, methods=["post"], url_path="mark-read")
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save(update_fields=["is_read", "updated_at"])
        return Response(NotificationSerializer(notification).data)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        updated = self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({"updated": updated})
