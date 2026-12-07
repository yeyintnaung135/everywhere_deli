from rest_framework import serializers

from apps.customers.models import Customer


class CustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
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
            "name": {"help_text": "Customer display name."},
            "phone": {"help_text": "Customer phone number."},
            "address": {"help_text": "Delivery or contact address."},
            "note": {"help_text": "Optional customer note."},
            "is_active": {"help_text": "Inactive customers stay in history and can be hidden with filters."},
        }


class CustomerWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ("name", "phone", "address", "note", "is_active")
        extra_kwargs = {
            "name": {"help_text": "Customer display name."},
            "phone": {"help_text": "Customer phone number."},
            "address": {"required": False, "help_text": "Delivery or contact address."},
            "note": {"required": False, "help_text": "Optional customer note."},
            "is_active": {"required": False, "help_text": "Set false to deactivate without deleting."},
        }

    def validate_name(self, value):
        name = value.strip()
        if not name:
            raise serializers.ValidationError("Name cannot be blank.")
        return name

    def validate_phone(self, value):
        phone = value.strip()
        if not phone:
            raise serializers.ValidationError("Phone cannot be blank.")
        return phone


class CustomerSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = CustomerSerializer()


class CustomerListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = CustomerSerializer(many=True)
    meta = serializers.DictField()
