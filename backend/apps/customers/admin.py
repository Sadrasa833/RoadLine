from django.contrib import admin

from .models import Customer


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = ("name", "company", "email", "phone", "created_at")
    search_fields = ("name", "company", "email", "phone")
    list_filter = ("created_at",)
    readonly_fields = ("id", "created_at", "updated_at")
