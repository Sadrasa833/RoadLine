from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models

from apps.common.models import BaseModel


class CompanySettings(BaseModel):
    company_name = models.CharField(max_length=160, default="SAM Services Group")
    legal_name = models.CharField(max_length=200, blank=True)
    tagline = models.CharField(max_length=200, blank=True)
    description = models.TextField(blank=True)
    hero_eyebrow = models.CharField(max_length=160, blank=True)
    hero_title = models.CharField(max_length=240, blank=True)
    hero_highlight = models.CharField(max_length=120, blank=True)
    hero_subtitle = models.TextField(blank=True)
    hero_image_url = models.CharField(max_length=500, blank=True)
    primary_phone = models.CharField(max_length=32, blank=True)
    emergency_phone = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)
    street_address = models.CharField(
        max_length=200, blank=True, default="642 Sheppard Ave East"
    )
    city = models.CharField(max_length=100, blank=True, default="Toronto")
    region = models.CharField(max_length=100, blank=True, default="Ontario")
    postal_code = models.CharField(max_length=20, blank=True, default="M2K 1B9")
    service_region = models.CharField(max_length=160, blank=True)
    hours = models.JSONField(default=dict, blank=True)
    social_links = models.JSONField(default=dict, blank=True)
    notification_emails = models.JSONField(default=list, blank=True)
    request_prefix = models.CharField(max_length=8, default="SAM")
    demo_notice = models.CharField(max_length=300, blank=True)
    is_configured = models.BooleanField(
        default=False,
        help_text="Set when verified contact and company details have been entered.",
    )

    class Meta:
        verbose_name = "company settings"
        verbose_name_plural = "company settings"

    def __str__(self):
        return self.company_name

    @property
    def full_address(self):
        region = (self.region or "").strip()
        if region.lower() in {"ontario", "on"}:
            region = "ON"
        locality = " ".join(
            part for part in (region, (self.postal_code or "").strip()) if part
        )
        city_line = ", ".join(
            part for part in ((self.city or "").strip(), locality) if part
        )
        return ", ".join(
            part
            for part in ((self.street_address or "").strip(), city_line)
            if part
        )

    def save(self, *args, **kwargs):
        self.pk = self.__class__.objects.values_list("pk", flat=True).first()
        if self.pk is None:
            self.pk = None
        super().save(*args, **kwargs)
        # UUIDModel does not auto-create sequentially, so enforce a single row.
        self.__class__.objects.exclude(pk=self.pk).delete()

    @classmethod
    def get_solo(cls):
        obj = cls.objects.first()
        if obj is None:
            obj = cls.objects.create()
        return obj


class WebsitePage(BaseModel):
    class Template(models.TextChoices):
        STANDARD = "standard", "Standard"
        LEGAL = "legal", "Legal"

    slug = models.SlugField(max_length=160, unique=True)
    title = models.CharField(max_length=200)
    subtitle = models.CharField(max_length=300, blank=True)
    body = models.TextField(help_text="Plain text. Separate paragraphs with a blank line.")
    template = models.CharField(
        max_length=20, choices=Template.choices, default=Template.STANDARD
    )
    seo_title = models.CharField(max_length=180, blank=True)
    seo_description = models.CharField(max_length=320, blank=True)
    is_published = models.BooleanField(default=True)
    last_reviewed_at = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return self.title


class Faq(BaseModel):
    class Category(models.TextChoices):
        GENERAL = "general", "General"
        SERVICE = "service", "Service"
        COVERAGE = "coverage", "Coverage"
        BILLING = "billing", "Billing"

    question = models.CharField(max_length=280)
    answer = models.TextField()
    category = models.CharField(
        max_length=20, choices=Category.choices, default=Category.GENERAL
    )
    service = models.ForeignKey(
        "services.Service",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="faqs",
    )
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_published = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["sort_order", "question"]
        verbose_name = "FAQ"
        verbose_name_plural = "FAQs"

    def __str__(self):
        return self.question


class Testimonial(BaseModel):
    author_name = models.CharField(max_length=120)
    company = models.CharField(max_length=160, blank=True)
    city = models.CharField(max_length=100, blank=True)
    quote = models.TextField()
    rating = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    source_url = models.URLField(blank=True)
    received_on = models.DateField(null=True, blank=True)
    consent_confirmed = models.BooleanField(default=False)
    is_sample = models.BooleanField(
        default=False,
        help_text="Sample content is visibly labelled as illustrative.",
    )
    service = models.ForeignKey(
        "services.Service",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="testimonials",
    )
    is_published = models.BooleanField(default=False, db_index=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "-created_at"]
        constraints = [
            models.CheckConstraint(
                check=(
                    models.Q(is_sample=True)
                    | models.Q(consent_confirmed=True)
                ),
                name="testimonial_requires_consent_or_sample_label",
            )
        ]

    def __str__(self):
        return f"{self.author_name} - {self.city}"


class ContactMessage(BaseModel):
    name = models.CharField(max_length=160)
    email = models.EmailField()
    phone = models.CharField(max_length=32, blank=True)
    subject = models.CharField(max_length=200)
    message = models.TextField()
    source_page = models.CharField(max_length=200, blank=True)
    consent = models.BooleanField(default=False)
    is_read = models.BooleanField(default=False, db_index=True)
    is_spam = models.BooleanField(default=False, db_index=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["is_read", "created_at"])]

    def __str__(self):
        return f"{self.name}: {self.subject}"
