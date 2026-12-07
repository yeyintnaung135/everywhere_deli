from django.apps import AppConfig


class CommonConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.common"

    def ready(self):
        import apps.common.checks  # noqa: F401
        import apps.common.schema  # noqa: F401
        import apps.common.signals  # noqa: F401
