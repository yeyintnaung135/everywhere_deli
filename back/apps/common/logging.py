import logging
import re

_SENSITIVE_PATTERNS = (
    re.compile(r"(Authorization\s*[:=]\s*Bearer\s+)(\S+)", re.IGNORECASE),
    re.compile(r"(access[\"']?\s*[:=]\s*[\"']?)([^\"'\s,]+)", re.IGNORECASE),
    re.compile(r"(refresh[\"']?\s*[:=]\s*[\"']?)([^\"'\s,]+)", re.IGNORECASE),
    re.compile(r"(password[\"']?\s*[:=]\s*[\"']?)([^\"'\s,]+)", re.IGNORECASE),
    re.compile(r"(secret(?:_key)?[\"']?\s*[:=]\s*[\"']?)([^\"'\s,]+)", re.IGNORECASE),
    re.compile(r"(DJANGO_SECRET_KEY\s*[:=]\s*)(\S+)", re.IGNORECASE),
    re.compile(r"(JWT_SIGNING_KEY\s*[:=]\s*)(\S+)", re.IGNORECASE),
)


def redact_secrets(message: str) -> str:
    redacted = message
    for pattern in _SENSITIVE_PATTERNS:
        redacted = pattern.sub(r"\1[REDACTED]", redacted)
    return redacted


class RedactSecretsFilter(logging.Filter):
    """Strip tokens, passwords, and secret keys from log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        try:
            message = record.getMessage()
        except Exception:
            return True
        redacted = redact_secrets(message)
        if redacted != message:
            record.msg = redacted
            record.args = ()
        return True
