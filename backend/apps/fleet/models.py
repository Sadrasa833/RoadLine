from django.db import models

from apps.common.models import BaseModel


class VehicleCategory(BaseModel):
    name = models.CharField(max_length=100, unique=True)
    slug = models.SlugField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "vehicle categories"

    def __str__(self):
        return self.name


class Vehicle(BaseModel):
    class Availability(models.TextChoices):
        AVAILABLE = "available", "Available"
        ON_JOB = "on_job", "On job"
        MAINTENANCE = "maintenance", "In maintenance"
        OUT_OF_SERVICE = "out_of_service", "Out of service"

    category = models.ForeignKey(
        VehicleCategory, on_delete=models.PROTECT, related_name="vehicles"
    )
    name = models.CharField(max_length=120)
    unit_number = models.CharField(max_length=40, unique=True, null=True, blank=True)
    description = models.TextField(blank=True)
    image_url = models.CharField(
        max_length=500,
        blank=True,
        help_text="Frontend image path or absolute image URL.",
    )
    image = models.ImageField(upload_to="fleet/", blank=True, null=True)
    capacity_kg = models.PositiveIntegerField(null=True, blank=True)
    deck_length_m = models.DecimalField(
        max_digits=5, decimal_places=2, null=True, blank=True
    )
    specs = models.JSONField(default=list, blank=True)
    plate_number = models.CharField(max_length=30, blank=True)
    maintenance_status = models.CharField(max_length=100, blank=True)
    availability = models.CharField(
        max_length=20, choices=Availability.choices, default=Availability.AVAILABLE
    )
    is_active = models.BooleanField(default=True, db_index=True)
    is_featured = models.BooleanField(default=False)
    is_demo = models.BooleanField(
        default=False,
        help_text="Sample record for development and demonstrations.",
    )
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        indexes = [
            models.Index(fields=["category", "is_active"]),
            models.Index(fields=["availability", "is_active"]),
        ]

    def __str__(self):
        return f"{self.name} ({self.unit_number})" if self.unit_number else self.name

    @property
    def display_image(self):
        if self.image:
            return self.image.url
        return self.image_url
