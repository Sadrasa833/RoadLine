from django.db import models

from apps.common.models import BaseModel
from apps.common.validators import validate_image_upload


class Service(BaseModel):
    class Category(models.TextChoices):
        ROADSIDE_ASSISTANCE = "roadside_assistance", "Roadside Assistance"
        TOWING = "towing", "Towing Services"
        TRANSPORTATION = "transportation", "Transportation"
        LEGACY = "legacy", "Legacy / uncategorized"

    title = models.CharField(max_length=160)
    slug = models.SlugField(max_length=180, unique=True)
    category = models.CharField(
        max_length=30, choices=Category.choices, default=Category.TOWING, db_index=True
    )
    summary = models.CharField(max_length=280)
    description = models.TextField(help_text="Use blank lines to separate paragraphs.")
    icon = models.CharField(
        max_length=40,
        default="truck",
        help_text="Name of a Lucide icon available in the frontend icon map.",
    )
    hero_image_url = models.CharField(
        max_length=500,
        blank=True,
        help_text="Frontend image path or absolute image URL.",
    )
    hero_image = models.ImageField(
        upload_to="services/",
        blank=True,
        null=True,
        validators=[validate_image_upload],
    )
    benefits = models.JSONField(
        default=list,
        blank=True,
        help_text='JSON list of benefit strings: ["...", "..."]',
    )
    process_steps = models.JSONField(
        default=list,
        blank=True,
        help_text='JSON list of objects: [{"title": "...", "description": "..."}]',
    )
    price_note = models.CharField(max_length=280, default="Contact dispatch for a quote.")
    featured = models.BooleanField(default=False, db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)
    is_legacy = models.BooleanField(
        default=False,
        db_index=True,
        help_text=(
            "Retained for historical requests and invoices. Legacy services are "
            "not available for new public requests."
        ),
    )
    sort_order = models.PositiveSmallIntegerField(default=0)
    related_services = models.ManyToManyField(
        "self", symmetrical=False, blank=True, related_name="related_to"
    )
    seo_title = models.CharField(max_length=180, blank=True)
    seo_description = models.CharField(max_length=320, blank=True)

    class Meta:
        ordering = ["sort_order", "title"]
        indexes = [
            models.Index(fields=["is_active", "featured"]),
            models.Index(fields=["category", "is_active"]),
        ]

    def __str__(self):
        return self.title

    @property
    def display_hero_image(self):
        if self.hero_image:
            return self.hero_image.url
        return self.hero_image_url

    @property
    def effective_category(self):
        from .catalog import effective_category_key

        return effective_category_key(self)

    @property
    def effective_category_label(self):
        from .catalog import SERVICE_CATEGORY_LABELS

        return SERVICE_CATEGORY_LABELS[self.effective_category]
