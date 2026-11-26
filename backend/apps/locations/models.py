from django.db import models

from apps.common.models import BaseModel


class ServiceArea(BaseModel):
    city = models.CharField(max_length=100)
    region = models.CharField(max_length=100)
    country = models.CharField(max_length=80, default="Canada")
    slug = models.SlugField(max_length=160, unique=True)
    description = models.TextField(blank=True)
    coverage_note = models.CharField(max_length=280, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    featured = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True, db_index=True)
    is_sample = models.BooleanField(
        default=False,
        help_text="Marks placeholder coverage awaiting operational confirmation.",
    )
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "city"]
        constraints = [
            models.UniqueConstraint(
                fields=["city", "region"], name="unique_city_region"
            )
        ]
        indexes = [models.Index(fields=["region", "is_active"])]

    def __str__(self):
        return f"{self.city}, {self.region}"


class Location(BaseModel):
    name = models.CharField(max_length=160)
    address_line_1 = models.CharField(max_length=200)
    address_line_2 = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100)
    region = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=80, default="Canada")
    phone = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)
    hours = models.JSONField(default=dict, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    is_primary = models.BooleanField(default=False)
    is_public = models.BooleanField(default=True)
    is_sample = models.BooleanField(
        default=False, help_text="Marks a placeholder facility not yet verified."
    )

    class Meta:
        ordering = ["-is_primary", "name"]

    def __str__(self):
        return self.name
