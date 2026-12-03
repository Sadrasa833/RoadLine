from django.conf import settings
from django.db import models

from apps.common.models import BaseModel


class ExecutiveAuditEvent(BaseModel):
    class Action(models.TextChoices):
        REPORT_EXPORT = "report_export", "Executive report export"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="executive_audit_events",
    )
    action = models.CharField(max_length=40, choices=Action.choices, db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["action", "created_at"]),
            models.Index(fields=["actor", "created_at"]),
        ]
        verbose_name = "executive audit event"
        verbose_name_plural = "executive audit events"

    def __str__(self):
        return f"{self.get_action_display()} at {self.created_at:%Y-%m-%d %H:%M}"
