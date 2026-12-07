from decimal import Decimal

from rest_framework import serializers

from apps.products.models import Product


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = (
            "id",
            "name",
            "sku",
            "description",
            "price",
            "is_active",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "created_at", "updated_at")
        extra_kwargs = {
            "name": {"help_text": "Product display name."},
            "sku": {"help_text": "Unique stock keeping unit."},
            "description": {"help_text": "Optional product description."},
            "price": {"help_text": "Selling price. Must be greater than zero."},
            "is_active": {"help_text": "Inactive products stay in history and can be hidden with filters."},
        }


class ProductWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ("name", "sku", "description", "price", "is_active")
        extra_kwargs = {
            "name": {"help_text": "Product display name."},
            "sku": {"help_text": "Unique stock keeping unit."},
            "description": {"required": False, "help_text": "Optional product description."},
            "price": {"help_text": "Selling price. Must be greater than zero."},
            "is_active": {"required": False, "help_text": "Set false to deactivate without deleting."},
        }

    def validate_name(self, value):
        name = value.strip()
        if not name:
            raise serializers.ValidationError("Name cannot be blank.")
        return name

    def validate_sku(self, value):
        sku = value.strip()
        if not sku:
            raise serializers.ValidationError("SKU cannot be blank.")
        queryset = Product.objects.filter(sku=sku)
        if self.instance is not None:
            queryset = queryset.exclude(pk=self.instance.pk)
        if queryset.exists():
            raise serializers.ValidationError("A product with this SKU already exists.")
        return sku

    def validate_price(self, value):
        if value is None or Decimal(value) <= 0:
            raise serializers.ValidationError("Price must be greater than zero.")
        return value


class ProductSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = ProductSerializer()


class ProductListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = ProductSerializer(many=True)
    meta = serializers.DictField()
