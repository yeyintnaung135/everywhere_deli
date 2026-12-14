"""Shared plain-text input cleaners for defense-in-depth XSS hardening."""

from __future__ import annotations

import re

from django.utils.html import strip_tags
from rest_framework.exceptions import ValidationError

_PHONE_RE = re.compile(r"^[0-9+\-() ]+$")
_CODE_RE = re.compile(r"^[A-Za-z0-9\-_./]+$")
# All C0 controls + DEL when newlines/tabs are disallowed.
_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]")
# Same set excluding LF/CR so multi-line notes can keep line breaks.
_CONTROL_CHARS_ALLOW_NEWLINES_RE = re.compile(r"[\x00-\x09\x0b\x0c\x0e-\x1f\x7f]")


def _as_text(value) -> str:
    if value is None:
        return ""
    return str(value)


def _reject_control_chars(text: str, *, allow_newlines: bool) -> None:
    pattern = _CONTROL_CHARS_ALLOW_NEWLINES_RE if allow_newlines else _CONTROL_CHARS_RE
    if pattern.search(text):
        raise ValidationError("Control characters are not allowed.")


def clean_plain_text(
    value,
    *,
    max_length: int,
    required: bool = False,
    allow_newlines: bool = False,
) -> str:
    """Strip tags/whitespace and enforce plain-text constraints."""
    text = _as_text(value).strip()
    text = strip_tags(text).strip()

    if not text:
        if required:
            raise ValidationError("This field may not be blank.")
        return ""

    if "<" in text or ">" in text:
        raise ValidationError("HTML markup is not allowed.")

    _reject_control_chars(text, allow_newlines=allow_newlines)

    if len(text) > max_length:
        raise ValidationError(f"Ensure this field has no more than {max_length} characters.")

    return text


def clean_phone(value, *, max_length: int = 30, required: bool = True) -> str:
    """Allow digits and common phone punctuation only."""
    phone = _as_text(value).strip()

    if not phone:
        if required:
            raise ValidationError("This field may not be blank.")
        return ""

    if len(phone) > max_length:
        raise ValidationError(f"Ensure this field has no more than {max_length} characters.")

    if not _PHONE_RE.fullmatch(phone):
        raise ValidationError(
            "Enter a valid phone number using digits and + - ( ) spaces only."
        )

    return phone


def clean_code(value, *, max_length: int, required: bool = False) -> str:
    """Normalize SKU / reference / tracking codes to a safe character set."""
    code = _as_text(value).strip()

    if not code:
        if required:
            raise ValidationError("This field may not be blank.")
        return ""

    if len(code) > max_length:
        raise ValidationError(f"Ensure this field has no more than {max_length} characters.")

    if not _CODE_RE.fullmatch(code):
        raise ValidationError(
            "Use only letters, numbers, and - _ . / characters."
        )

    return code


def clean_search(value, *, max_length: int = 100) -> str:
    """Cap and normalize list/search query parameters."""
    search = _as_text(value).strip()

    if len(search) > max_length:
        raise ValidationError(f"Ensure this field has no more than {max_length} characters.")

    return search


def get_search_param(query_params, *, max_length: int = 100) -> str:
    """Read `search` from query params and reject oversized payloads with 400."""
    return clean_search(query_params.get("search"), max_length=max_length)


def get_optional_date_param(query_params, name: str):
    """Read an optional YYYY-MM-DD query param; blank means unset."""
    from datetime import date

    raw = query_params.get(name)
    if raw in (None, ""):
        return None
    try:
        return date.fromisoformat(str(raw))
    except ValueError as exc:
        raise ValidationError({name: ["Enter a valid date (YYYY-MM-DD)."]}) from exc
