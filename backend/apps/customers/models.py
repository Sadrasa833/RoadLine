from django.conf import settings
from django.db import models

from apps.common.models import BaseModel

from .normalization import normalize_email, normalize_phone


class Customer(BaseModel):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="customer_profile",
    )
    name = models.CharField(max_length=160)
    company = models.CharField(max_length=160, blank=True)
    email = models.EmailField(db_index=True)
    phone = models.CharField(max_length=32, db_index=True)
    alternate_phone = models.CharField(max_length=32, blank=True)
    notes = models.TextField(blank=True)
    # Canonical identity keys. Display values remain in ``email``/``phone``.
    normalized_email = models.CharField(max_length=254, editable=False)
    normalized_phone = models.CharField(max_length=32, editable=False)

    class Meta:
        ordering = ["name"]
        indexes = [
            models.Index(fields=["email", "phone"]),
            models.Index(fields=["normalized_phone"], name="customers_n_phone_idx"),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["normalized_email", "normalized_phone"],
                name="unique_customer_identity",
                condition=~models.Q(normalized_email="")
                & ~models.Q(normalized_phone=""),
            )
        ]

    def __str__(self):
        return f"{self.name} ({self.email})"

    def save(self, *args, **kwargs):
        self.email = normalize_email(self.email)
        self.normalized_email = normalize_email(self.email)
        self.normalized_phone = normalize_phone(self.phone)

        update_fields = kwargs.get("update_fields")
        if update_fields is not None:
            update_fields = set(update_fields)
            if "email" in update_fields:
                update_fields.add("normalized_email")
            if "phone" in update_fields or "normalized_phone" in update_fields:
                update_fields.add("normalized_phone")
            kwargs["update_fields"] = update_fields
        super().save(*args, **kwargs)
