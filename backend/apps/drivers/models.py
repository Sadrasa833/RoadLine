from django.conf import settings
from django.db import models

from apps.common.models import BaseModel


class Driver(BaseModel):
    class EmploymentStatus(models.TextChoices):
        ACTIVE = "active", "Active"
        LEAVE = "leave", "On leave"
        INACTIVE = "inactive", "Inactive"

    class Availability(models.TextChoices):
        AVAILABLE = "available", "Available"
        ON_JOB = "on_job", "On job"
        OFF_DUTY = "off_duty", "Off duty"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="driver_profile",
    )
    full_name = models.CharField(max_length=160)
    phone = models.CharField(max_length=32)
    email = models.EmailField(blank=True)
    licence_number = models.CharField(max_length=60, blank=True)
    licence_class = models.CharField(max_length=20, blank=True)
    licence_expiry = models.DateField(null=True, blank=True)
    employment_status = models.CharField(
        max_length=20,
        choices=EmploymentStatus.choices,
        default=EmploymentStatus.ACTIVE,
        db_index=True,
    )
    availability = models.CharField(
        max_length=20,
        choices=Availability.choices,
        default=Availability.AVAILABLE,
        db_index=True,
    )
    default_vehicle = models.ForeignKey(
        "fleet.Vehicle",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="default_drivers",
    )
    notes = models.TextField(blank=True)
    is_demo = models.BooleanField(
        default=False,
        help_text="Sample record for development and demonstrations.",
    )

    class Meta:
        ordering = ["full_name"]
        indexes = [models.Index(fields=["availability", "employment_status"])]

    def __str__(self):
        return self.full_name
