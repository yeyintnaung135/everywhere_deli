from decimal import Decimal

from rest_framework import serializers

from apps.common.validators import clean_code, clean_plain_text
from apps.orders.models import Order, OrderItem
from apps.returns.models import (
    Refund,
    RefundMethod,
    RefundStatus,
    ReturnItem,
    ReturnRequest,
    ReturnStatus,
)


class ReturnItemSerializer(serializers.ModelSerializer):
    order_item = serializers.IntegerField(source="order_item_id", read_only=True)
    product = serializers.IntegerField(source="order_item.product_id", read_only=True)
    product_name = serializers.CharField(
        source="order_item.product_name",
        read_only=True,
    )
    unit_price = serializers.DecimalField(
        source="order_item.unit_price",
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )
    order_quantity = serializers.DecimalField(
        source="order_item.quantity",
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = ReturnItem
        fields = (
            "id",
            "order_item",
            "product",
            "product_name",
            "quantity",
            "unit_price",
            "order_quantity",
        )
        extra_kwargs = {
            "quantity": {
                "help_text": "Quantity to return. Cannot exceed remaining unreturned quantity.",
            },
        }


class RefundSerializer(serializers.ModelSerializer):
    return_request = serializers.IntegerField(source="return_request_id", read_only=True)
    order = serializers.IntegerField(source="return_request.order_id", read_only=True)
    order_number = serializers.CharField(
        source="return_request.order.order_number",
        read_only=True,
    )

    class Meta:
        model = Refund
        fields = (
            "id",
            "return_request",
            "order",
            "order_number",
            "amount",
            "method",
            "status",
            "reference_number",
            "note",
            "refunded_at",
            "created_at",
        )
        extra_kwargs = {
            "amount": {"help_text": "Refund amount. Must be greater than zero."},
            "method": {"help_text": "cash, kpay, or aya_pay."},
            "status": {"help_text": "pending, completed, or failed."},
            "reference_number": {"help_text": "Optional refund receipt or transfer reference."},
        }


class ReturnRequestSerializer(serializers.ModelSerializer):
    order = serializers.IntegerField(source="order_id", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    customer_name = serializers.CharField(source="order.customer.name", read_only=True)
    customer_phone = serializers.CharField(source="order.customer.phone", read_only=True)
    items = ReturnItemSerializer(many=True, read_only=True)

    class Meta:
        model = ReturnRequest
        fields = (
            "id",
            "order",
            "order_number",
            "order_status",
            "customer_name",
            "customer_phone",
            "reason",
            "status",
            "items",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            "reason": {"help_text": "Why the customer is returning items."},
            "status": {
                "help_text": "requested, approved, received, refunded, or rejected.",
            },
        }


class ReturnRequestDetailSerializer(ReturnRequestSerializer):
    refunds = RefundSerializer(many=True, read_only=True)

    class Meta(ReturnRequestSerializer.Meta):
        fields = ReturnRequestSerializer.Meta.fields + ("refunds",)


class ReturnItemWriteSerializer(serializers.Serializer):
    order_item = serializers.PrimaryKeyRelatedField(
        queryset=OrderItem.objects.all(),
        help_text="Order item id to return.",
    )
    quantity = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Quantity to return. Must be greater than zero.",
    )

    def validate_quantity(self, value):
        if Decimal(value) <= 0:
            raise serializers.ValidationError("Quantity must be greater than zero.")
        return value


class ReturnRequestCreateSerializer(serializers.Serializer):
    order = serializers.PrimaryKeyRelatedField(
        queryset=Order.objects.all(),
        help_text="Order id. Must be shipping or completed.",
    )
    reason = serializers.CharField(
        max_length=2000,
        help_text="Why the customer is returning items.",
    )
    items = ReturnItemWriteSerializer(
        many=True,
        help_text="One or more order items and quantities to return.",
    )

    def validate_reason(self, value):
        return clean_plain_text(value, max_length=2000, required=True, allow_newlines=True)

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("At least one return item is required.")
        return value


class ReturnRequestUpdateSerializer(serializers.Serializer):
    reason = serializers.CharField(
        required=False,
        max_length=2000,
        help_text="Replacement reason. Only allowed while status is requested.",
    )
    items = ReturnItemWriteSerializer(
        many=True,
        required=False,
        help_text="Replacement return items. Only allowed while status is requested.",
    )

    def validate_reason(self, value):
        return clean_plain_text(value, max_length=2000, required=True, allow_newlines=True)

    def validate_items(self, value):
        if value is not None and not value:
            raise serializers.ValidationError("At least one return item is required.")
        return value


class ReturnStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=(
            (ReturnStatus.APPROVED, "Approved"),
            (ReturnStatus.RECEIVED, "Received"),
            (ReturnStatus.REJECTED, "Rejected"),
        ),
        help_text=(
            "Target status. Use approve/reject from requested, or received from approved. "
            "Record a refund to mark the return as refunded."
        ),
    )


class RefundWriteSerializer(serializers.Serializer):
    amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text=(
            "Refund amount. Must be greater than zero and cannot exceed the remaining "
            "refundable return value."
        ),
    )
    method = serializers.ChoiceField(
        choices=RefundMethod.choices,
        help_text="cash, kpay, or aya_pay.",
    )
    status = serializers.ChoiceField(
        choices=RefundStatus.choices,
        required=False,
        default=RefundStatus.COMPLETED,
        help_text="Defaults to completed. Completed refunds move the return to refunded.",
    )
    reference_number = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=100,
    )
    note = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )
    refunded_at = serializers.DateTimeField(required=False, allow_null=True)

    def validate_amount(self, value):
        if Decimal(value) <= 0:
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value

    def validate_reference_number(self, value):
        return clean_code(value, max_length=100, required=False)

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class ReturnSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = ReturnRequestDetailSerializer()


class ReturnListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = ReturnRequestSerializer(many=True)
    meta = serializers.DictField()


class RefundSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = RefundSerializer()


class RefundListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = RefundSerializer(many=True)
    meta = serializers.DictField()
