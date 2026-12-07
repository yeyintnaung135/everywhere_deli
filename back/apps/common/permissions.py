from rest_framework.permissions import BasePermission


def user_role(user) -> str | None:
    if not user or not user.is_authenticated:
        return None
    if user.is_superuser:
        return "admin"
    if user.is_staff:
        return "staff"
    return None


class IsAdminRole(BasePermission):
    """Allow only Admin users (`is_superuser=True`)."""

    message = "Admin access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.is_superuser)


class IsStaffRole(BasePermission):
    """Allow only Staff users (`is_staff=True` and `is_superuser=False`)."""

    message = "Staff access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user.is_staff
            and not user.is_superuser
        )


class IsStaffOrAdmin(BasePermission):
    """Allow Admin and Staff users."""

    message = "Staff or admin access is required."

    def has_permission(self, request, view):
        return user_role(request.user) in {"admin", "staff"} and request.user.is_active
