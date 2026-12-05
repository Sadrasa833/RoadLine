"""Normalize customer identity and enforce one profile per email/phone pair.

The data migration inspects existing rows first. Duplicate rows that share a
canonical email/phone key are merged into the oldest profile:

* every service request is re-pointed at the surviving profile;
* empty company, alternate phone, or user links are filled from duplicates;
* duplicate notes are appended with provenance;
* the duplicate profile row is removed only after its requests are moved.

Customer user accounts are never deleted. This data merge cannot be reversed
automatically, so the reverse operation is intentionally a no-op.
"""
import re

from django.db import migrations, models


def _normalize_email(value):
    return (value or "").strip().lower()


def _normalize_phone(value):
    digits = re.sub(r"\D", "", value or "")
    if digits.startswith("00"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    return digits


def normalize_and_merge_customers(apps, schema_editor):
    Customer = apps.get_model("customers", "Customer")
    ServiceRequest = apps.get_model("requests", "ServiceRequest")

    groups = {}
    for customer in Customer.objects.order_by("created_at", "id").iterator():
        email_key = _normalize_email(customer.email)
        phone_key = _normalize_phone(customer.phone)
        Customer.objects.filter(pk=customer.pk).update(
            normalized_email=email_key,
            normalized_phone=phone_key,
        )
        if email_key and phone_key:
            groups.setdefault((email_key, phone_key), []).append(customer.pk)

    for customer_ids in groups.values():
        if len(customer_ids) < 2:
            continue
        keeper_id = customer_ids[0]
        keeper = Customer.objects.get(pk=keeper_id)
        notes = [keeper.notes.strip()] if keeper.notes.strip() else []
        company = keeper.company
        alternate_phone = keeper.alternate_phone
        user_id = keeper.user_id

        for duplicate_id in customer_ids[1:]:
            duplicate = Customer.objects.get(pk=duplicate_id)
            ServiceRequest.objects.filter(customer_id=duplicate_id).update(
                customer_id=keeper_id
            )
            if not company and duplicate.company:
                company = duplicate.company
            if not alternate_phone and duplicate.alternate_phone:
                alternate_phone = duplicate.alternate_phone
            if user_id is None and duplicate.user_id is not None:
                user_id = duplicate.user_id
            marker = (
                f"Merged duplicate customer {duplicate.pk} "
                f"({duplicate.name} <{duplicate.email}> / {duplicate.phone})."
            )
            if duplicate.notes.strip():
                marker = f"{marker}\nOriginal notes: {duplicate.notes.strip()}"
            notes.append(marker)
            Customer.objects.filter(pk=duplicate_id).delete()

        Customer.objects.filter(pk=keeper_id).update(
            company=company,
            alternate_phone=alternate_phone,
            user_id=user_id,
            notes="\n\n".join(notes),
        )


class Migration(migrations.Migration):
    dependencies = [
        ("customers", "0001_initial"),
        ("requests", "0003_invoice_requests_in_status_c80fbf_idx_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="customer",
            name="normalized_email",
            field=models.CharField(default="", editable=False, max_length=254),
            preserve_default=False,
        ),
        migrations.AddField(
            model_name="customer",
            name="normalized_phone",
            field=models.CharField(default="", editable=False, max_length=32),
            preserve_default=False,
        ),
        migrations.RunPython(
            normalize_and_merge_customers,
            reverse_code=migrations.RunPython.noop,
        ),
        migrations.AddIndex(
            model_name="customer",
            index=models.Index(
                fields=["normalized_phone"],
                name="customers_n_phone_idx",
            ),
        ),
        migrations.AddConstraint(
            model_name="customer",
            constraint=models.UniqueConstraint(
                condition=(
                    ~models.Q(normalized_email="")
                    & ~models.Q(normalized_phone="")
                ),
                fields=("normalized_email", "normalized_phone"),
                name="unique_customer_identity",
            ),
        ),
    ]
