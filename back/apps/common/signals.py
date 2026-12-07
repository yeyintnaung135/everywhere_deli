from django.db.models.signals import post_migrate
from django.dispatch import receiver

from apps.common.services import ensure_default_roles


@receiver(post_migrate)
def seed_roles_after_migrate(sender, **kwargs):
    if sender.name in {"apps.common", "common"}:
        ensure_default_roles()
