from django.contrib.auth import authenticate
from django.contrib.auth.validators import UnicodeUsernameValidator
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from apps.common.models import Role
from apps.common.permissions import user_role
from apps.common.validators import clean_plain_text


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(
        help_text="Username for an Admin, Manager, Staff, or Delivery Staff account.",
    )
    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"},
        help_text="Account password. Never returned in responses or examples.",
    )

    def validate(self, attrs):
        username = attrs.get("username")
        password = attrs.get("password")
        user = authenticate(
            request=self.context.get("request"),
            username=username,
            password=password,
        )
        if user is None:
            raise AuthenticationFailed("Invalid username or password.")
        if not user.is_active:
            raise AuthenticationFailed("This account is inactive.")
        attrs["user"] = user
        return attrs


class RefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField(
        help_text="Refresh token issued by login or a previous refresh.",
    )


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField(
        help_text="Refresh token to blacklist. The matching access token must be sent as a Bearer token.",
    )


class TokenPairSerializer(serializers.Serializer):
    access = serializers.CharField(
        help_text="Short-lived JWT access token. Send as Authorization: Bearer <access_token>.",
    )
    refresh = serializers.CharField(
        help_text="Refresh token used to obtain a new token pair.",
    )


class MeSerializer(serializers.Serializer):
    id = serializers.IntegerField(help_text="User primary key.")
    username = serializers.CharField(help_text="Django username.")
    email = serializers.EmailField(allow_blank=True, help_text="Account email, if set.")
    first_name = serializers.CharField(allow_blank=True)
    last_name = serializers.CharField(allow_blank=True)
    is_staff = serializers.BooleanField(help_text="Django admin-site flag kept in sync with the assigned role.")
    is_superuser = serializers.BooleanField(help_text="True for Admin users.")
    role = serializers.ChoiceField(
        choices=Role.API_ROLE_CHOICES,
        help_text="Role from the roles table: admin, manager, staff, or delivery_staff.",
    )

    @staticmethod
    def from_user(user):
        return {
            "id": user.id,
            "username": user.username,
            "email": user.email or "",
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
            "role": user_role(user),
        }


class SuccessEnvelopeSerializer(serializers.Serializer):
    success = serializers.BooleanField(help_text="Always true for successful responses.")
    data = serializers.DictField(help_text="Endpoint payload.")


class LoginSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = TokenPairSerializer()


class MeSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = MeSerializer()


class RoleSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField()
    description = serializers.CharField(allow_blank=True)


class UserCreateSerializer(serializers.Serializer):
    username = serializers.CharField(
        max_length=150,
        validators=[UnicodeUsernameValidator()],
        help_text="Unique username for the new account.",
    )
    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"},
        help_text="Account password. Never returned in responses or examples.",
    )
    email = serializers.EmailField(required=False, allow_blank=True, max_length=254)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    role = serializers.ChoiceField(
        choices=(
            (Role.ADMIN, "Admin"),
            (Role.MANAGER, "Manager"),
            (Role.STAFF, "Staff"),
            (Role.DELIVERY_STAFF, "Delivery Staff"),
        ),
        help_text=(
            "Admins may create admin, manager, staff, or delivery_staff. "
            "Managers may create staff or delivery_staff."
        ),
    )

    def validate_first_name(self, value):
        return clean_plain_text(value, max_length=150, required=False)

    def validate_last_name(self, value):
        return clean_plain_text(value, max_length=150, required=False)


class UserSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    username = serializers.CharField()
    email = serializers.EmailField(allow_blank=True)
    first_name = serializers.CharField(allow_blank=True)
    last_name = serializers.CharField(allow_blank=True)
    is_active = serializers.BooleanField()
    is_staff = serializers.BooleanField()
    is_superuser = serializers.BooleanField()
    role = serializers.ChoiceField(
        choices=Role.API_ROLE_CHOICES,
        allow_null=True,
    )

    @staticmethod
    def from_user(user):
        return {
            "id": user.id,
            "username": user.username,
            "email": user.email or "",
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_active": user.is_active,
            "is_staff": user.is_staff,
            "is_superuser": user.is_superuser,
            "role": user_role(user),
        }


class RoleListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = RoleSerializer(many=True)


class UserSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = UserSerializer()


class UserListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = UserSerializer(many=True)
    meta = serializers.DictField()


class EmptySuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = serializers.DictField()


class ErrorEnvelopeSerializer(serializers.Serializer):
    success = serializers.BooleanField(help_text="Always false for error responses.")
    data = serializers.DictField(help_text="Empty object on errors.")
    errors = serializers.DictField(
        help_text="Field-level validation errors or a detail message.",
    )
    message = serializers.CharField(help_text="Human-readable error summary.")
