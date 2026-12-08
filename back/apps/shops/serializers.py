from rest_framework import serializers

from apps.common.validators import clean_phone, clean_plain_text
from apps.shops.models import Shop


class ShopSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shop
        fields = (
            "id",
            "name",
            "phone",
            "address",
            "note",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")
        extra_kwargs = {
            "name": {"help_text": "Shop / OS display name."},
            "phone": {"help_text": "Optional shop phone number."},
            "address": {"help_text": "Pickup or shop address."},
            "note": {"help_text": "Optional shop note."},
            "is_active": {
                "help_text": "Inactive shops stay in history and can be hidden with filters."
            },
        }


class ShopWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shop
        fields = ("name", "phone", "address", "note", "is_active")
        extra_kwargs = {
            "name": {"max_length": 150, "help_text": "Shop / OS display name."},
            "phone": {
                "required": False,
                "allow_blank": True,
                "max_length": 30,
                "help_text": "Optional shop phone number.",
            },
            "address": {
                "required": False,
                "allow_blank": True,
                "max_length": 2000,
                "help_text": "Pickup or shop address.",
            },
            "note": {
                "required": False,
                "allow_blank": True,
                "max_length": 2000,
                "help_text": "Optional shop note.",
            },
            "is_active": {
                "required": False,
                "help_text": "Set false to deactivate without deleting.",
            },
        }

    def validate_name(self, value):
        return clean_plain_text(value, max_length=150, required=True)

    def validate_phone(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_address(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class ShopSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = ShopSerializer()


class ShopListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = ShopSerializer(many=True)
    meta = serializers.DictField()
