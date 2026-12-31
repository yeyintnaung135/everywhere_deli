from rest_framework import serializers

from apps.common.locations import (
    DEFAULT_LOCATION,
    INVALID_CITY,
    INVALID_TOWNSHIP,
    canonicalize_city,
    canonicalize_township,
)
from apps.common.validators import clean_phone, clean_plain_text
from apps.customers.models import Customer


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = (
            "id",
            "name",
            "phone",
            "phone2",
            "address",
            "city",
            "township",
            "note",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")
        extra_kwargs = {
            "name": {"help_text": "Customer display name."},
            "phone": {"help_text": "Customer phone number."},
            "phone2": {"help_text": "Optional secondary phone number."},
            "address": {"help_text": "Delivery or contact address."},
            "city": {"help_text": "City. Defaults to Yangon."},
            "township": {"help_text": "Township. Defaults to Yangon."},
            "note": {"help_text": "Optional customer note."},
            "is_active": {"help_text": "Inactive customers stay in history and can be hidden with filters."},
        }


class CustomerWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = (
            "name",
            "phone",
            "phone2",
            "address",
            "city",
            "township",
            "note",
            "is_active",
        )
        extra_kwargs = {
            "name": {"max_length": 150, "help_text": "Customer display name."},
            "phone": {"max_length": 30, "help_text": "Customer phone number."},
            "phone2": {
                "required": False,
                "allow_blank": True,
                "max_length": 30,
                "help_text": "Optional secondary phone number.",
            },
            "address": {
                "required": False,
                "allow_blank": True,
                "max_length": 2000,
                "help_text": "Delivery or contact address.",
            },
            "city": {
                "required": False,
                "allow_blank": True,
                "max_length": 100,
                "help_text": "City. Defaults to Yangon.",
            },
            "township": {
                "required": False,
                "allow_blank": True,
                "max_length": 100,
                "help_text": "Township. Defaults to Yangon.",
            },
            "note": {
                "required": False,
                "allow_blank": True,
                "max_length": 2000,
                "help_text": "Optional customer note.",
            },
            "is_active": {"required": False, "help_text": "Set false to deactivate without deleting."},
        }

    def validate_name(self, value):
        return clean_plain_text(value, max_length=150, required=True)

    def validate_phone(self, value):
        return clean_phone(value, max_length=30, required=True)

    def validate_phone2(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_address(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)

    def validate_city(self, value):
        cleaned = clean_plain_text(value, max_length=100, required=False)
        if not cleaned:
            return DEFAULT_LOCATION
        canonical = canonicalize_city(cleaned)
        if canonical:
            return canonical
        if self.instance and cleaned == self.instance.city:
            return cleaned
        raise serializers.ValidationError(INVALID_CITY)

    def validate_township(self, value):
        cleaned = clean_plain_text(value, max_length=100, required=False)
        return cleaned or DEFAULT_LOCATION

    def validate(self, attrs):
        city = attrs.get("city")
        township = attrs.get("township")
        if city is None:
            city = self.instance.city if self.instance else DEFAULT_LOCATION
        if township is None:
            township = (
                self.instance.township if self.instance else DEFAULT_LOCATION
            )

        canonical = canonicalize_township(city, township)
        if canonical:
            attrs["township"] = canonical
            return attrs
        if (
            self.instance
            and township == self.instance.township
            and city == self.instance.city
        ):
            return attrs
        raise serializers.ValidationError({"township": [INVALID_TOWNSHIP]})

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class CustomerSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = CustomerSerializer()


class CustomerListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = CustomerSerializer(many=True)
    meta = serializers.DictField()
