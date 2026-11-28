"""Request workflow domain services.

HTTP views call these functions; they never write request.status directly.
Every transition is atomic, auditable, and appends status history.
"""
from django.db import transaction
from django.utils import timezone

from apps.common.exceptions import RequestWorkflowError as ValidationError
from apps.drivers.models import Driver
from apps.fleet.models import Vehicle
from apps.notifications.models import Notification
from apps.notifications.tasks import send_request_received_emails, send_status_notification

from .models import RequestStatusHistory, ServiceRequest

ALLOWED_TRANSITIONS = {
    ServiceRequest.Status.NEW: {
        ServiceRequest.Status.PENDING_REVIEW,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.PENDING_REVIEW: {
        ServiceRequest.Status.QUOTED,
        ServiceRequest.Status.CONFIRMED,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.QUOTED: {
        ServiceRequest.Status.CONFIRMED,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.CONFIRMED: {
        ServiceRequest.Status.DRIVER_ASSIGNED,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.DRIVER_ASSIGNED: {
        ServiceRequest.Status.EN_ROUTE,
        ServiceRequest.Status.CONFIRMED,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.EN_ROUTE: {
        ServiceRequest.Status.IN_PROGRESS,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.IN_PROGRESS: {
        ServiceRequest.Status.COMPLETED,
        ServiceRequest.Status.CANCELLED,
    },
    ServiceRequest.Status.COMPLETED: set(),
    ServiceRequest.Status.CANCELLED: set(),
}

ACTIVE_ASSIGNMENT_STATUSES = {
    ServiceRequest.Status.CONFIRMED,
    ServiceRequest.Status.DRIVER_ASSIGNED,
    ServiceRequest.Status.EN_ROUTE,
    ServiceRequest.Status.IN_PROGRESS,
}

STATUS_CUSTOMER_MESSAGES = {
    ServiceRequest.Status.PENDING_REVIEW: (
        "Your request is being reviewed by our dispatch team. We will contact you "
        "to confirm availability and pricing."
    ),
    ServiceRequest.Status.QUOTED: (
        "A quote has been prepared for your request. Please contact dispatch to "
        "review and accept it. A quote is not a confirmed job until accepted."
    ),
    ServiceRequest.Status.CONFIRMED: (
        "Your request has been confirmed. Dispatch will assign a driver and contact "
        "you with the next details."
    ),
    ServiceRequest.Status.DRIVER_ASSIGNED: (
        "A driver and truck have been assigned to your request. Dispatch will contact "
        "you if any coordination is needed."
    ),
    ServiceRequest.Status.EN_ROUTE: "Your driver is en route to the pickup location.",
    ServiceRequest.Status.IN_PROGRESS: "Service is now in progress.",
    ServiceRequest.Status.COMPLETED: (
        "Your service has been marked complete. Thank you for choosing us."
    ),
    ServiceRequest.Status.CANCELLED: "Your request has been cancelled.",
}


def available_transitions(request_obj):
    return sorted(
        ALLOWED_TRANSITIONS.get(request_obj.status, set()),
    )


def _release_resource(resource, field_name, request_pk):
    """Free a driver/vehicle only when no other active job still uses it."""
    if resource is None:
        return
    resource = resource.__class__.objects.select_for_update().get(pk=resource.pk)
    still_assigned = (
        ServiceRequest.objects.filter(
            **{field_name: resource}, status__in=ACTIVE_ASSIGNMENT_STATUSES
        )
        .exclude(pk=request_pk)
        .exists()
    )
    if not still_assigned and resource.availability == resource.Availability.ON_JOB:
        resource.availability = resource.Availability.AVAILABLE
        resource.save(update_fields=["availability", "updated_at"])


def _free_assignment(request_obj):
    _release_resource(request_obj.assigned_driver, "assigned_driver", request_obj.pk)
    _release_resource(request_obj.assigned_vehicle, "assigned_vehicle", request_obj.pk)
    request_obj.assigned_driver = None
    request_obj.assigned_vehicle = None


def _validate_transition(request_obj, to_status, note, cancellation_reason):
    if to_status not in dict(ServiceRequest.Status.choices):
        raise ValidationError({"to_status": "Unknown request status."})
    if request_obj.status == to_status:
        raise ValidationError({"to_status": "The request is already in that status."})
    if to_status not in ALLOWED_TRANSITIONS.get(request_obj.status, set()):
        allowed = ", ".join(available_transitions(request_obj)) or "none"
        raise ValidationError(
            {
                "to_status": (
                    f"Cannot move from {request_obj.get_status_display()} to "
                    f"{dict(ServiceRequest.Status.choices).get(to_status)}. "
                    f"Allowed next statuses: {allowed}."
                )
            }
        )
    if to_status == ServiceRequest.Status.DRIVER_ASSIGNED and not request_obj.assigned_driver:
        raise ValidationError(
            {"to_status": "Assign a driver and vehicle before moving to driver assigned."}
        )
    if to_status == ServiceRequest.Status.CANCELLED and not cancellation_reason.strip():
        raise ValidationError(
            {"cancellation_reason": "A cancellation reason is required."}
        )
    if to_status == ServiceRequest.Status.COMPLETED and not request_obj.final_price:
        raise ValidationError(
            {
                "final_price": (
                    "Record the final price before marking this request complete."
                )
            }
        )


@transaction.atomic
def transition_request(
    request_obj,
    to_status,
    *,
    actor=None,
    note="",
    cancellation_reason="",
):
    request_obj = ServiceRequest.objects.select_for_update().get(pk=request_obj.pk)
    _validate_transition(request_obj, to_status, note, cancellation_reason)
    from_status = request_obj.status

    if (
        to_status == ServiceRequest.Status.CONFIRMED
        and from_status == ServiceRequest.Status.DRIVER_ASSIGNED
    ):
        _free_assignment(request_obj)
        update_fields_extra = ["assigned_driver", "assigned_vehicle"]
    else:
        update_fields_extra = []

    request_obj.status = to_status
    update_fields = ["status", "updated_at", *update_fields_extra]
    if to_status == ServiceRequest.Status.COMPLETED:
        request_obj.completed_at = timezone.now()
        update_fields.append("completed_at")
        _release_resource(request_obj.assigned_driver, "assigned_driver", request_obj.pk)
        _release_resource(request_obj.assigned_vehicle, "assigned_vehicle", request_obj.pk)
    elif to_status == ServiceRequest.Status.CANCELLED:
        request_obj.cancelled_at = timezone.now()
        request_obj.cancellation_reason = cancellation_reason
        update_fields.extend(["cancelled_at", "cancellation_reason"])
        _free_assignment(request_obj)
        if "assigned_driver" not in update_fields:
            update_fields.extend(["assigned_driver", "assigned_vehicle"])
    request_obj.save(update_fields=update_fields)

    history_note = note.strip()
    if cancellation_reason:
        history_note = (
            f"{history_note}\nCancellation reason: {cancellation_reason}".strip()
        )
    RequestStatusHistory.objects.create(
        request=request_obj,
        from_status=from_status,
        to_status=to_status,
        note=history_note,
        changed_by=actor if getattr(actor, "is_authenticated", False) else None,
    )

    notification = Notification.objects.create(
        kind=Notification.Kind.REQUEST_STATUS,
        title=f"{request_obj.reference} moved to {request_obj.get_status_display()}",
        message=(
            f"{request_obj.reference} was updated from "
            f"{dict(ServiceRequest.Status.choices).get(from_status, from_status)} "
            f"to {request_obj.get_status_display()}."
        ),
        request=request_obj,
        recipient_email=request_obj.customer_email,
    )

    body = (
        f"Reference: {request_obj.reference}\n\n"
        f"{STATUS_CUSTOMER_MESSAGES.get(to_status, 'Your request status has changed.')}\n\n"
        "Please contact dispatch if you have any questions."
    )
    if note:
        body += f"\n\nNote from dispatch: {note}"
    transaction.on_commit(
        lambda: send_status_notification.delay(
            str(request_obj.pk), request_obj.get_status_display(), body
        )
    )
    return request_obj, notification


@transaction.atomic
def create_service_request(
    *,
    service,
    validated_data,
    customer=None,
    source="website",
):
    request_obj = ServiceRequest.objects.create(
        service=service,
        customer=customer,
        reference="",
        **validated_data,
    )
    RequestStatusHistory.objects.create(
        request=request_obj,
        from_status="",
        to_status=ServiceRequest.Status.NEW,
        note="Request submitted through the public website.",
    )
    notification = Notification.objects.create(
        kind=Notification.Kind.REQUEST_RECEIVED,
        title=f"New service request {request_obj.reference}",
        message=(
            f"{request_obj.customer_name} requested "
            f"{request_obj.service.title} from "
            f"{request_obj.pickup_address}, {request_obj.pickup_city}."
        ),
        request=request_obj,
        recipient_email=request_obj.customer_email,
    )
    transaction.on_commit(
        lambda: send_request_received_emails.delay(
            str(request_obj.pk), str(notification.pk)
        )
    )
    return request_obj


@transaction.atomic
def assign_driver_and_vehicle(
    request_obj,
    *,
    driver,
    vehicle,
    actor=None,
    note="",
):
    request_obj = ServiceRequest.objects.select_for_update().get(pk=request_obj.pk)
    if request_obj.status not in {
        ServiceRequest.Status.CONFIRMED,
        ServiceRequest.Status.DRIVER_ASSIGNED,
    }:
        raise ValidationError(
            {
                "status": (
                    "Requests must be confirmed before a driver can be assigned."
                )
            }
        )

    # Lock the resources so two dispatchers cannot assign the same unit.
    driver = Driver.objects.select_for_update().get(pk=driver.pk)
    vehicle = Vehicle.objects.select_for_update().get(pk=vehicle.pk)

    current_driver = request_obj.assigned_driver
    current_vehicle = request_obj.assigned_vehicle
    driver_is_current = bool(current_driver and current_driver.pk == driver.pk)
    vehicle_is_current = bool(current_vehicle and current_vehicle.pk == vehicle.pk)

    if driver.employment_status != driver.EmploymentStatus.ACTIVE:
        raise ValidationError({"driver_id": "This driver is not active."})
    if driver.availability != driver.Availability.AVAILABLE and not driver_is_current:
        raise ValidationError({"driver_id": "This driver is not available."})
    if not vehicle.is_active or (
        vehicle.availability != vehicle.Availability.AVAILABLE and not vehicle_is_current
    ):
        raise ValidationError({"vehicle_id": "This vehicle is not available."})
    if vehicle.category_id is None:
        raise ValidationError({"vehicle_id": "Invalid vehicle."})

    previous_driver = current_driver if not driver_is_current else None
    previous_vehicle = current_vehicle if not vehicle_is_current else None

    if previous_driver:
        _release_resource(previous_driver, "assigned_driver", request_obj.pk)
    if previous_vehicle:
        _release_resource(previous_vehicle, "assigned_vehicle", request_obj.pk)

    request_obj.assigned_driver = driver
    request_obj.assigned_vehicle = vehicle
    if request_obj.status == ServiceRequest.Status.CONFIRMED:
        request_obj.status = ServiceRequest.Status.DRIVER_ASSIGNED
        from_status = ServiceRequest.Status.CONFIRMED
        request_obj.save(
            update_fields=[
                "assigned_driver",
                "assigned_vehicle",
                "status",
                "updated_at",
            ]
        )
        RequestStatusHistory.objects.create(
            request=request_obj,
            from_status=from_status,
            to_status=ServiceRequest.Status.DRIVER_ASSIGNED,
            note=note or "Driver and vehicle assigned.",
            changed_by=actor if getattr(actor, "is_authenticated", False) else None,
        )
    else:
        request_obj.save(
            update_fields=["assigned_driver", "assigned_vehicle", "updated_at"]
        )
        RequestStatusHistory.objects.create(
            request=request_obj,
            from_status=request_obj.status,
            to_status=request_obj.status,
            note=note or "Driver and vehicle reassigned.",
            changed_by=actor if getattr(actor, "is_authenticated", False) else None,
        )

    driver.availability = driver.Availability.ON_JOB
    driver.save(update_fields=["availability", "updated_at"])
    vehicle.availability = vehicle.Availability.ON_JOB
    vehicle.save(update_fields=["availability", "updated_at"])

    Notification.objects.create(
        kind=Notification.Kind.DRIVER_ASSIGNED,
        title=f"Driver assigned to {request_obj.reference}",
        message=(
            f"{driver.full_name} and {vehicle.name} have been assigned to request "
            f"{request_obj.reference}."
        ),
        request=request_obj,
        recipient_email=request_obj.customer_email,
    )
    return request_obj
