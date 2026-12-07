from django.contrib.auth import authenticate
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from apps.common.permissions import user_role


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(
        help_text="Django username for an Admin or Staff account.",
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
    is_staff = serializers.BooleanField(help_text="True for Staff and Admin users.")
    is_superuser = serializers.BooleanField(help_text="True for Admin users.")
    role = serializers.ChoiceField(
        choices=("admin", "staff"),
        help_text="Mapped role: admin for superusers, staff for staff users.",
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
