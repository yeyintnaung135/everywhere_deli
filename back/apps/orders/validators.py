"""Query-param parsers for order list filters."""

from __future__ import annotations

from rest_framework.exceptions import ValidationError

from apps.orders.models import OrderStatus

_STATUS_VALUES = frozenset(OrderStatus.values)
_MAX_STATUS_LEN = 32


def parse_order_status(value, *, field_name: str = "status"):
    """
    Allowlist order status query values.

    Empty/missing -> None.
    Valid enum value (case-insensitive) -> canonical OrderStatus value.
    Anything else (including SQL/XSS-looking payloads) -> 400 ValidationError.

    Values are only ever used in ORM lookups, never concatenated into SQL.
    """
    if value is None:
        return None

    text = str(value).strip()
    if not text:
        return None

    if len(text) > _MAX_STATUS_LEN:
        raise ValidationError({field_name: ["Invalid order status."]})

    # Reject anything outside simple status tokens before enum check.
    if not text.replace("_", "").isalpha():
        raise ValidationError({field_name: ["Invalid order status."]})

    normalized = text.lower()
    if normalized not in _STATUS_VALUES:
        raise ValidationError({field_name: ["Invalid order status."]})

    return normalized
