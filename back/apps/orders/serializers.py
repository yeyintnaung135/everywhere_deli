from decimal import Decimal

from rest_framework import serializers

from apps.common.validators import clean_plain_text
from apps.customers.models import Customer
from apps.orders.models import Order, OrderItem, OrderStatus
from apps.orders.selectors import PAYMENT_PAID, PAYMENT_PARTIAL, PAYMENT_UNPAID
from apps.payments.models import Payment
from apps.products.models import Product

PAYMENT_STATUS_CHOICES = (
    (PAYMENT_UNPAID, "Unpaid"),
    (PAYMENT_PARTIAL, "Partial"),
    (PAYMENT_PAID, "Paid"),
)


class OrderCustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ("id", "name", "phone", "is_active")


class OrderItemSerializer(serializers.ModelSerializer):
    product = serializers.IntegerField(source="product_id", read_only=True)

    class Meta:
        model = OrderItem
        fields = (
            "id",
            "product",
            "product_name",
            "quantity",
            "unit_price",
            "subtotal",
        )


class OrderItemWriteSerializer(serializers.Serializer):
    product = serializers.PrimaryKeyRelatedField(
        queryset=Product.objects.all(),
        help_text="Product id to add to the order.",
    )
    quantity = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        help_text="Quantity. Must be greater than zero.",
    )

    def validate_quantity(self, value):
        if Decimal(value) <= 0:
            raise serializers.ValidationError("Quantity must be greater than zero.")
        return value


class OrderPaymentSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = (
            "id",
            "amount",
            "method",
            "status",
            "reference_number",
            "note",
            "paid_at",
            "created_at",
        )


class OrderSerializer(serializers.ModelSerializer):
    customer = OrderCustomerSerializer(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    total_paid = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
        help_text="Sum of completed payments.",
    )
    remaining_balance = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
        help_text="Order total minus completed payments.",
    )
    payment_status = serializers.ChoiceField(
        choices=PAYMENT_STATUS_CHOICES,
        read_only=True,
        help_text="Derived unpaid, partial, or paid state.",
    )

    class Meta:
        model = Order
        fields = (
            "id",
            "order_number",
            "customer",
            "status",
            "items",
            "subtotal",
            "discount_amount",
            "delivery_fee",
            "total_amount",
            "total_paid",
            "remaining_balance",
            "payment_status",
            "note",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            "order_number": {"help_text": "Server-generated unique order number."},
            "status": {"help_text": "Order workflow status."},
            "subtotal": {"help_text": "Sum of item subtotals."},
            "discount_amount": {"help_text": "Discount applied to the subtotal."},
            "delivery_fee": {"help_text": "Delivery fee added to the order."},
            "total_amount": {"help_text": "Subtotal minus discount plus delivery fee."},
        }


class OrderDetailSerializer(OrderSerializer):
    payments = OrderPaymentSummarySerializer(many=True, read_only=True)

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ("payments",)


class OrderCreateSerializer(serializers.Serializer):
    customer = serializers.PrimaryKeyRelatedField(
        queryset=Customer.objects.all(),
        help_text="Customer id for this order.",
    )
    items = OrderItemWriteSerializer(many=True, help_text="Order line items.")
    discount_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        default=Decimal("0.00"),
        help_text="Optional discount. Cannot exceed the subtotal.",
    )
    delivery_fee = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        default=Decimal("0.00"),
        help_text="Optional delivery fee.",
    )
    note = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )

    def validate_items(self, value):
        if not value:
            raise serializers.ValidationError("At least one order item is required.")
        return value

    def validate_discount_amount(self, value):
        if Decimal(value) < 0:
            raise serializers.ValidationError("Discount cannot be negative.")
        return value

    def validate_delivery_fee(self, value):
        if Decimal(value) < 0:
            raise serializers.ValidationError("Delivery fee cannot be negative.")
        return value

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class OrderUpdateSerializer(serializers.Serializer):
    customer = serializers.PrimaryKeyRelatedField(
        queryset=Customer.objects.all(),
        required=False,
        help_text="Replacement customer id.",
    )
    items = OrderItemWriteSerializer(
        many=True,
        required=False,
        help_text="Replacement line items. Allowed only before shipping.",
    )
    discount_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        help_text="Replacement discount amount.",
    )
    delivery_fee = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        help_text="Replacement delivery fee.",
    )
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    status = serializers.ChoiceField(
        choices=OrderStatus.choices,
        required=False,
        help_text="Next workflow status. Invalid transitions return 409.",
    )

    def validate_items(self, value):
        if value is not None and len(value) == 0:
            raise serializers.ValidationError("At least one order item is required.")
        return value

    def validate_discount_amount(self, value):
        if Decimal(value) < 0:
            raise serializers.ValidationError("Discount cannot be negative.")
        return value

    def validate_delivery_fee(self, value):
        if Decimal(value) < 0:
            raise serializers.ValidationError("Delivery fee cannot be negative.")
        return value

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class OrderStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=OrderStatus.choices,
        help_text="Target order status.",
    )


class OrderSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = OrderDetailSerializer()


class OrderListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = OrderSerializer(many=True)
    meta = serializers.DictField()
