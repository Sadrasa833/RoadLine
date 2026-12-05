from unittest.mock import patch

from django.db import IntegrityError, transaction
from django.test import TestCase

from apps.customers.models import Customer
from apps.customers.normalization import normalize_email, normalize_phone
from apps.customers.services import get_or_create_customer


class CustomerNormalizationTests(TestCase):
    def test_email_and_phone_normalization(self):
        self.assertEqual(normalize_email("  ALEX@Example.COM "), "alex@example.com")
        self.assertEqual(normalize_phone("+1 (416) 555-0123"), "4165550123")
        self.assertEqual(normalize_phone("001-416-555-0123"), "4165550123")
        self.assertEqual(normalize_phone("416.555.0123 ext 9"), "41655501239")
        self.assertEqual(normalize_phone(""), "")

    def test_get_or_create_matches_case_and_formatting(self):
        customer, created = get_or_create_customer(
            name="Alex Morgan",
            email="ALEX@Example.com",
            phone="+1 (416) 555-0123",
        )
        self.assertTrue(created)
        self.assertEqual(customer.email, "alex@example.com")
        self.assertEqual(customer.normalized_email, "alex@example.com")
        self.assertEqual(customer.normalized_phone, "4165550123")

        same, created_again = get_or_create_customer(
            name="Alex Morgan",
            email="alex@example.com ",
            phone="416-555-0123",
        )
        self.assertFalse(created_again)
        self.assertEqual(same.pk, customer.pk)
        self.assertEqual(Customer.objects.count(), 1)

    def test_different_identity_creates_a_second_customer(self):
        first, _ = get_or_create_customer(
            name="Alex Morgan",
            email="alex@example.com",
            phone="416-555-0123",
        )
        second, created = get_or_create_customer(
            name="Alex Morgan",
            email="alex@example.com",
            phone="416-555-9999",
        )
        self.assertTrue(created)
        self.assertNotEqual(first.pk, second.pk)

    def test_database_rejects_duplicate_normalized_identity(self):
        Customer.objects.create(
            name="Alex Morgan",
            email="Alex@Example.com",
            phone="416-555-0123",
        )
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Customer.objects.create(
                    name="Duplicate",
                    email="alex@example.com",
                    phone="+1 416 555 0123",
                )

    def test_unrelated_integrity_error_is_not_hidden(self):
        with patch.object(
            Customer.objects,
            "create",
            side_effect=IntegrityError("simulated unrelated constraint"),
        ):
            with self.assertRaises(IntegrityError):
                get_or_create_customer(
                    name="Failure Case",
                    email="failure@example.com",
                    phone="416-555-0199",
                )
