from rest_framework.permissions import BasePermission

API_ROLES = {"admin", "manager", "staff", "delivery_staff"}


def user_role(user) -> str | None:
    if not user or not getattr(user, "is_authenticated", False):
        return None
    role = getattr(user, "role", None)
    if role is not None:
        return role.name
    return None


class IsAdminRole(BasePermission):
    """Allow Admin accounts."""

    message = "Admin access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) == "admin"
        )


class IsManagerRole(BasePermission):
    """Allow Manager accounts. Admins are included."""

    message = "Manager access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in {"admin", "manager"}
        )


class IsStaffRole(BasePermission):
    """Allow only Staff accounts."""

    message = "Staff access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) == "staff"
        )


class IsDeliveryStaffRole(BasePermission):
    """Allow only Delivery Staff accounts."""

    message = "Delivery Staff access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) == "delivery_staff"
        )


class IsStaffOrAdmin(BasePermission):
    """Allow Admin, Manager, Staff, and Delivery Staff users."""

    message = "Admin, manager, staff, or delivery staff access is required."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in API_ROLES
        )


class CanManageCatalog(BasePermission):
    """Allow Admin, Manager, and Staff to create, update, or delete catalog records."""

    message = "Admin, manager, or staff access is required to change customers or products."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in {"admin", "manager", "staff"}
        )


class CanManageOrders(BasePermission):
    """Allow Admin, Manager, and Staff to create or update orders and payments."""

    message = "Admin, manager, or staff access is required to change orders or payments."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in {"admin", "manager", "staff"}
        )


class CanManageDeliveries(BasePermission):
    """Allow Admin, Manager, and Staff to assign deliveries and record provider payments."""

    message = "Admin, manager, or staff access is required to change deliveries or provider payments."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in {"admin", "manager", "staff"}
        )


class CanManageReturns(BasePermission):
    """Allow Admin, Manager, and Staff to manage return requests and refunds."""

    message = "Admin, manager, or staff access is required to change returns or refunds."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in {"admin", "manager", "staff"}
        )


class CanCreateUsers(BasePermission):
    """Allow Admins and Managers to create users within their hierarchy."""

    message = "You do not have permission to create users."

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and user_role(user) in {"admin", "manager"}
        )
