from django.contrib import admin

from .models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("title", "kind", "recipient_email", "is_read", "is_sent", "created_at")
    list_filter = ("kind", "is_read", "is_sent", "created_at")
    search_fields = ("title", "message", "recipient_email")
    readonly_fields = (
        "id",
        "kind",
        "title",
        "message",
        "request",
        "recipient_email",
        "is_sent",
        "sent_at",
        "error_message",
        "created_at",
        "updated_at",
    )
    actions = ("mark_read", "mark_unread")

    @admin.action(description="Mark selected notifications as read")
    def mark_read(self, request, queryset):
        updated = queryset.update(is_read=True)
        self.message_user(request, f"{updated} notifications marked as read.")

    @admin.action(description="Mark selected notifications as unread")
    def mark_unread(self, request, queryset):
        updated = queryset.update(is_read=False)
        self.message_user(request, f"{updated} notifications marked as unread.")
