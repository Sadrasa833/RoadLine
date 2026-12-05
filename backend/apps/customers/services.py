"""Concurrency-safe customer identity resolution."""
from __future__ import annotations

from django.db import IntegrityError, transaction

from .models import Customer
from .normalization import normalize_email, normalize_phone


def find_customer(*, email: str, phone: str) -> Customer | None:
    return Customer.objects.filter(
        normalized_email=normalize_email(email),
        normalized_phone=normalize_phone(phone),
    ).first()


def get_or_create_customer(
    *,
    name: str,
    email: str,
    phone: str,
) -> tuple[Customer, bool]:
    """Return the canonical customer for an email/phone pair.

    The database unique constraint is the source of truth. A losing writer in
    a concurrent race re-reads the winning row inside the caller's transaction.
    An IntegrityError caused by anything other than that unique identity
    constraint (for example a missing required column) is re-raised because the
    follow-up lookup cannot find a matching customer.
    """
    email_key = normalize_email(email)
    phone_key = normalize_phone(phone)

    existing = Customer.objects.filter(
        normalized_email=email_key,
        normalized_phone=phone_key,
    ).first()
    if existing is not None:
        return existing, False

    try:
        with transaction.atomic():
            customer = Customer.objects.create(
                name=name,
                email=email_key,
                phone=phone,
            )
        return customer, True
    except IntegrityError:
        customer = Customer.objects.filter(
            normalized_email=email_key,
            normalized_phone=phone_key,
        ).first()
        if customer is None:
            raise
        return customer, False
