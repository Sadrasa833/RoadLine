import logging

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

logger = logging.getLogger(__name__)


def _company_signature(settings_obj):
    lines = [settings_obj.company_name]
    if settings_obj.primary_phone:
        lines.append(f"Phone: {settings_obj.primary_phone}")
    if settings_obj.email:
        lines.append(f"Email: {settings_obj.email}")
    if settings_obj.full_address:
        lines.append(settings_obj.full_address)
    return "\n".join(lines)


def _send_and_record(subject, body, recipients, notification_id=None):
    if not recipients:
        return 0
    sent = send_mail(
        subject=subject,
        message=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=recipients,
        fail_silently=False,
    )
    if notification_id:
        from .models import Notification

        Notification.objects.filter(pk=notification_id).update(
            is_sent=True, sent_at=timezone.now(), error_message=""
        )
    return sent


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_request_received_emails(self, request_id, notification_id=None):
    from apps.content.models import CompanySettings
    from apps.requests.models import ServiceRequest

    try:
        request_obj = ServiceRequest.objects.select_related("service").get(pk=request_id)
        settings_obj = CompanySettings.get_solo()
        customer_body = (
            f"Hi {request_obj.customer_name},\n\n"
            f"We received your {request_obj.service.title} request "
            f"(reference {request_obj.reference}).\n\n"
            f"Service category: {request_obj.service.effective_category_label}\n"
            "This confirms receipt only. A dispatcher will review the details and "
            "contact you to confirm availability and pricing.\n\n"
            f"Pickup: {request_obj.pickup_address}, {request_obj.pickup_city}\n"
            f"Timing: {request_obj.get_request_type_display()}\n\n"
            f"{_company_signature(settings_obj)}"
        )
        details_summary = ", ".join(
            f"{key.replace('_', ' ')}: {value}"
            for key, value in (request_obj.service_details or {}).items()
            if value not in (None, "")
        )
        destination_line = (
            f"{request_obj.destination_address}, {request_obj.destination_city}".strip(", ")
            if request_obj.destination_address or request_obj.destination_city
            else ("To be confirmed" if request_obj.destination_unknown else "Not applicable")
        )
        _send_and_record(
            subject=f"Request received - {request_obj.reference}",
            body=customer_body,
            recipients=[request_obj.customer_email],
            notification_id=notification_id,
        )
        staff_recipients = settings_obj.notification_emails or settings.STAFF_NOTIFICATION_EMAILS
        staff_body = (
            f"New request {request_obj.reference}\n"
            f"Service: {request_obj.service.title}\n"
            f"Category: {request_obj.service.effective_category_label}\n"
            f"Customer: {request_obj.customer_name} / {request_obj.customer_phone}\n"
            f"Pickup: {request_obj.pickup_address}, {request_obj.pickup_city}\n"
            f"Destination: {destination_line}\n"
            f"Service details: {details_summary or 'None provided'}\n"
            f"Priority: {request_obj.get_priority_display()}\n"
            f"Open the operations console to review and confirm."
        )
        _send_and_record(
            subject=f"[Dispatch] New request {request_obj.reference}",
            body=staff_body,
            recipients=staff_recipients,
        )
    except ServiceRequest.DoesNotExist:
        logger.warning("Request %s no longer exists", request_id)
    except Exception as exc:
        logger.exception("Failed to send request emails for %s", request_id)
        if notification_id:
            from .models import Notification

            Notification.objects.filter(pk=notification_id).update(
                error_message=str(exc)[:1000]
            )
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_status_notification(self, request_id, status_label, message):
    from apps.content.models import CompanySettings
    from apps.requests.models import ServiceRequest

    try:
        request_obj = ServiceRequest.objects.get(pk=request_id)
        settings_obj = CompanySettings.get_solo()
        _send_and_record(
            subject=(
                f"Update on request {request_obj.reference}: {status_label}"
            ),
            body=f"{message}\n\n{_company_signature(settings_obj)}",
            recipients=[request_obj.customer_email],
        )
    except ServiceRequest.DoesNotExist:
        logger.warning("Request %s no longer exists", request_id)
    except Exception as exc:
        logger.exception("Failed to send status notification for %s", request_id)
        raise self.retry(exc=exc)


def _invalidate_failed_tracking_code(verification_id):
    if not verification_id:
        return
    from apps.requests.models import TrackingVerification

    TrackingVerification.objects.filter(
        pk=verification_id,
        consumed_at__isnull=True,
    ).update(consumed_at=timezone.now(), updated_at=timezone.now())


@shared_task(bind=True, max_retries=2, default_retry_delay=30)
def send_tracking_verification_email(self, request_id, code, verification_id=None):
    from apps.content.models import CompanySettings
    from apps.requests.models import ServiceRequest

    try:
        request_obj = ServiceRequest.objects.get(pk=request_id)
        settings_obj = CompanySettings.get_solo()
        minutes = max(1, settings.TRACKING_OTP_TTL_SECONDS // 60)
        body = (
            f"Your tracking verification code for {request_obj.reference} is:\n\n"
            f"{code}\n\n"
            f"This code expires in {minutes} minutes and can be used once. "
            "If you did not request this code, you can ignore this email.\n\n"
            "For your security, do not share this code with anyone.\n\n"
            f"{_company_signature(settings_obj)}"
        )
        _send_and_record(
            subject=f"Tracking verification code - {request_obj.reference}",
            body=body,
            recipients=[request_obj.customer_email],
        )
    except ServiceRequest.DoesNotExist:
        logger.warning("Request %s no longer exists", request_id)
        _invalidate_failed_tracking_code(verification_id)
    except Exception as exc:
        logger.exception("Failed to send tracking verification for %s", request_id)
        if self.request.retries >= self.max_retries:
            _invalidate_failed_tracking_code(verification_id)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def send_contact_notification(self, contact_id):
    from apps.content.models import CompanySettings, ContactMessage

    try:
        contact = ContactMessage.objects.get(pk=contact_id)
        settings_obj = CompanySettings.get_solo()
        recipients = (
            settings_obj.notification_emails or settings.STAFF_NOTIFICATION_EMAILS
        )
        body = (
            f"Contact message from {contact.name}\n"
            f"Email: {contact.email}\nPhone: {contact.phone or 'Not provided'}\n"
            f"Subject: {contact.subject}\n\n{contact.message}"
        )
        _send_and_record(
            subject=f"[Website] {contact.subject}",
            body=body,
            recipients=recipients,
        )
    except ContactMessage.DoesNotExist:
        logger.warning("Contact message %s no longer exists", contact_id)
    except Exception as exc:
        logger.exception("Failed to send contact notification for %s", contact_id)
        raise self.retry(exc=exc)
