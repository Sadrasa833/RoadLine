"""Canonical customer identity normalization.

Email addresses are compared case-insensitively with surrounding whitespace
removed. Phone numbers keep their original display value on the customer
record but are compared using digits only, with the international ``00``
prefix and the North American ``1`` country code removed. This is deliberately
conservative: it never rewrites the stored display value and it avoids
guessing area codes or extensions.
"""
from __future__ import annotations

import re

_DIGITS = re.compile(r"\D")


def normalize_email(value: str | None) -> str:
    return (value or "").strip().lower()


def normalize_phone(value: str | None) -> str:
    digits = _DIGITS.sub("", value or "")
    if digits.startswith("00"):
        digits = digits[2:]
    if len(digits) == 11 and digits.startswith("1"):
        digits = digits[1:]
    return digits
