from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.common.exceptions import ConflictError
from apps.common.models import Role
from apps.common.permissions import user_role

User = get_user_model()

ROLE_FLAGS = {
    Role.ADMIN: {"is_staff": True, "is_superuser": True},
    Role.MANAGER: {"is_staff": True, "is_superuser": False},
    Role.STAFF: {"is_staff": True, "is_superuser": False},
    Role.DELIVERY_STAFF: {"is_staff": True, "is_superuser": False},
}

CREATABLE_ROLES = {
    Role.ADMIN: {Role.MANAGER, Role.STAFF, Role.DELIVERY_STAFF},
    Role.MANAGER: {Role.STAFF, Role.DELIVERY_STAFF},
    Role.STAFF: set(),
    Role.DELIVERY_STAFF: set(),
}


def get_role(name: str) -> Role:
    try:
        return Role.objects.get(name=name)
    except Role.DoesNotExist as exc:
        raise ValidationError({"role": [f"Role '{name}' is not configured."]}) from exc


def assign_role(user, role_name: str):
    role = get_role(role_name)
    flags = ROLE_FLAGS.get(role_name, {"is_staff": True, "is_superuser": False})
    User.objects.filter(pk=user.pk).update(
        role=role,
        is_staff=flags["is_staff"],
        is_superuser=flags["is_superuser"],
    )
    user.role = role
    user.is_staff = flags["is_staff"]
    user.is_superuser = flags["is_superuser"]
    user.refresh_from_db()
    return user.role


def ensure_default_roles():
    defaults = {
        Role.SUPERUSER: "Legacy superuser role retained for historical rows.",
        Role.ADMIN: "Can create Manager, Staff, and Delivery Staff users.",
        Role.MANAGER: "Can create Staff and Delivery Staff users.",
        Role.STAFF: "Can operate assigned business workflows.",
        Role.DELIVERY_STAFF: "Can operate delivery workflows.",
    }
    for name, description in defaults.items():
        Role.objects.get_or_create(name=name, defaults={"description": description})


@transaction.atomic
def create_user_with_role(*, actor, username, password, role_name, email="", first_name="", last_name=""):
    actor_role = user_role(actor)
    allowed = CREATABLE_ROLES.get(actor_role, set())
    if role_name not in allowed:
        raise PermissionDenied("You cannot create a user with that role.")
    if role_name == Role.ADMIN:
        raise PermissionDenied("Admin accounts cannot be created through the API.")
    if User.objects.filter(username=username).exists():
        raise ConflictError("A user with that username already exists.")

    role = get_role(role_name)
    flags = ROLE_FLAGS[role_name]
    user = User(
        username=username,
        email=email or "",
        first_name=first_name or "",
        last_name=last_name or "",
        is_active=True,
        is_staff=flags["is_staff"],
        is_superuser=flags["is_superuser"],
        role=role,
    )
    try:
        validate_password(password, user=user)
    except DjangoValidationError as exc:
        raise ValidationError({"password": list(exc.messages)}) from exc

    user.set_password(password)
    try:
        user.full_clean()
    except DjangoValidationError as exc:
        if hasattr(exc, "message_dict"):
            raise ValidationError(exc.message_dict) from exc
        raise ValidationError({"detail": list(exc.messages)}) from exc
    user.save()
    return user
