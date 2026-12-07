from pathlib import Path

from django.conf import settings
from django.core.checks import Error, Warning, register

# Keep in sync with config.settings.INSECURE_SECRET_KEY
_INSECURE_SECRET_KEY = "django-insecure-dev-only-change-me"


@register()
def check_deployment_readiness(app_configs, **kwargs):
    """Surface insecure deployment configuration during manage.py check."""
    errors = []

    if settings.SECRET_KEY == _INSECURE_SECRET_KEY:
        hint = "Set DJANGO_SECRET_KEY in the environment (see .env.example)."
        if settings.DEBUG:
            errors.append(
                Warning(
                    "DJANGO_SECRET_KEY is using the insecure development default.",
                    hint=hint,
                    id="common.W001",
                )
            )
        else:
            errors.append(
                Error(
                    "DJANGO_SECRET_KEY must not use the insecure development default when DEBUG is False.",
                    hint=hint,
                    id="common.E001",
                )
            )

    if not settings.DEBUG and not settings.ALLOWED_HOSTS:
        errors.append(
            Error(
                "ALLOWED_HOSTS is empty while DEBUG is False.",
                hint="Set ALLOWED_HOSTS to your production hostnames.",
                id="common.E002",
            )
        )

    if not settings.DEBUG and not settings.CORS_ALLOWED_ORIGINS:
        errors.append(
            Warning(
                "CORS_ALLOWED_ORIGINS is empty while DEBUG is False.",
                hint="Set CORS_ALLOWED_ORIGINS to trusted frontend origins.",
                id="common.W002",
            )
        )

    repo_root = Path(settings.BASE_DIR).parent
    gitignore = repo_root / ".gitignore"
    if gitignore.exists():
        ignored = gitignore.read_text(encoding="utf-8")
        if ".env" not in ignored:
            errors.append(
                Error(
                    ".env is not listed in .gitignore.",
                    hint="Add .env to .gitignore so secrets are never committed.",
                    id="common.E003",
                )
            )
    else:
        errors.append(
            Warning(
                ".gitignore is missing; cannot confirm .env is ignored.",
                id="common.W003",
            )
        )

    env_example = repo_root / ".env.example"
    if not env_example.exists():
        errors.append(
            Warning(
                ".env.example is missing.",
                hint="Commit a template of required environment variables without secrets.",
                id="common.W004",
            )
        )

    return errors
