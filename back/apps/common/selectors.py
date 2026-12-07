from django.contrib.auth import get_user_model

from apps.common.models import Role
from apps.common.permissions import user_role

User = get_user_model()


def list_roles():
    return Role.objects.filter(name__in=Role.API_ROLE_NAMES)


def list_users_for_actor(actor):
    queryset = User.objects.select_related("role").order_by("id")
    role = user_role(actor)
    if role == "admin":
        return queryset
    if role == "manager":
        return queryset.filter(role__name__in=["staff", "delivery_staff"])
    return queryset.none()
