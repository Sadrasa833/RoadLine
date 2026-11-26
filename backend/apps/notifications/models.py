from django.db import models

from apps.common.models import BaseModel


class Notification(BaseModel):
    class Kind(models.TextChoices):
        REQUEST_RECEIVED = "request_received", "Request received"
        REQUEST_STATUS = "request_status", "Request status changed"
        DRIVER_ASSIGNED = "driver_assigned", "Driver assigned"
        CONTACT = "contact", "Contact message"
        SYSTEM = "system", "System"

    kind = models.CharField(max_length=30, choices=Kind.choices, db_index=True)
    title = models.CharField(max_length=200)
    message = models.TextField()
    request = models.ForeignKey(
        "requests.ServiceRequest",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )
    recipient_email = models.EmailField(blank=True)
    is_read = models.BooleanField(default=False, db_index=True)
    is_sent = models.BooleanField(default=False)
    sent_at = models.DateTimeField(null=True, blank=True)
    error_message = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["is_read", "created_at"])]

    def __str__(self):
        return self.title
