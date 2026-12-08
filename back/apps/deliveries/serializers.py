from decimal import Decimal

from rest_framework import serializers

from apps.common.validators import clean_code, clean_phone, clean_plain_text
from apps.deliveries.models import (
    Delivery,
    DeliveryPayment,
    DeliveryPaymentMethod,
    DeliveryPaymentStatus,
    DeliveryProvider,
    DeliveryStatus,
)
from apps.deliveries.selectors import PAYMENT_PAID, PAYMENT_PARTIAL, PAYMENT_UNPAID
from apps.orders.models import Order

PAYMENT_STATUS_CHOICES = (
    (PAYMENT_UNPAID, "Unpaid"),
    (PAYMENT_PARTIAL, "Partial"),
    (PAYMENT_PAID, "Paid"),
)


class DeliveryPaymentSerializer(serializers.ModelSerializer):
    delivery = serializers.IntegerField(source="delivery_id", read_only=True)
    order = serializers.IntegerField(source="delivery.order_id", read_only=True)
    order_number = serializers.CharField(
        source="delivery.order.order_number",
        read_only=True,
    )
    provider = serializers.CharField(source="delivery.provider", read_only=True)

    class Meta:
        model = DeliveryPayment
        fields = (
            "id",
            "delivery",
            "order",
            "order_number",
            "provider",
            "amount",
            "method",
            "status",
            "reference_number",
            "note",
            "paid_at",
            "created_at",
        )
        extra_kwargs = {
            "amount": {"help_text": "Provider payment amount. Must be greater than zero."},
            "method": {
                "help_text": "cash, kpay, or aya_pay. Royal AYA Pay charges are recorded manually.",
            },
            "status": {"help_text": "pending, completed, or failed."},
            "reference_number": {"help_text": "Optional provider receipt or transfer reference."},
        }


class DeliverySerializer(serializers.ModelSerializer):
    order = serializers.IntegerField(source="order_id", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.status", read_only=True)
    customer_name = serializers.CharField(source="order.customer.name", read_only=True)
    customer_phone = serializers.CharField(source="order.customer.phone", read_only=True)
    total_paid = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
        help_text="Sum of completed provider payments.",
    )
    remaining_charge = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
        help_text="Provider charge minus completed provider payments.",
    )
    payment_status = serializers.ChoiceField(
        choices=PAYMENT_STATUS_CHOICES,
        read_only=True,
        help_text="Derived unpaid, partial, or paid state for the provider charge.",
    )

    class Meta:
        model = Delivery
        fields = (
            "id",
            "order",
            "order_number",
            "order_status",
            "customer_name",
            "customer_phone",
            "provider",
            "tracking_number",
            "rider_name",
            "rider_phone",
            "provider_charge",
            "total_paid",
            "remaining_charge",
            "payment_status",
            "status",
            "note",
            "assigned_at",
            "delivered_at",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            "provider": {"help_text": "royal or biker."},
            "tracking_number": {"help_text": "Optional Royal tracking or internal reference."},
            "rider_name": {"help_text": "Optional rider name, typically used for Biker."},
            "rider_phone": {"help_text": "Optional rider phone number."},
            "provider_charge": {"help_text": "Amount payable to Royal or Biker."},
            "status": {"help_text": "Delivery workflow status."},
        }


class DeliveryDetailSerializer(DeliverySerializer):
    payments = DeliveryPaymentSerializer(many=True, read_only=True)

    class Meta(DeliverySerializer.Meta):
        fields = DeliverySerializer.Meta.fields + ("payments",)


class DeliveryCreateSerializer(serializers.Serializer):
    order = serializers.PrimaryKeyRelatedField(
        queryset=Order.objects.all(),
        help_text="Order id to assign a delivery to. Each order can have one delivery.",
    )
    provider = serializers.ChoiceField(
        choices=DeliveryProvider.choices,
        help_text="royal or biker.",
    )
    tracking_number = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=100,
    )
    rider_name = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=150,
    )
    rider_phone = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=30,
    )
    provider_charge = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        default=Decimal("0.00"),
        help_text="Amount payable to the delivery provider.",
    )
    note = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )
    status = serializers.ChoiceField(
        choices=(
            (DeliveryStatus.PENDING, "Pending"),
            (DeliveryStatus.ASSIGNED, "Assigned"),
        ),
        required=False,
        default=DeliveryStatus.PENDING,
        help_text="New deliveries start as pending or assigned.",
    )

    def validate_tracking_number(self, value):
        return clean_code(value, max_length=100, required=False)

    def validate_rider_name(self, value):
        return clean_plain_text(value, max_length=150, required=False)

    def validate_rider_phone(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_provider_charge(self, value):
        if Decimal(value) < 0:
            raise serializers.ValidationError("Provider charge cannot be negative.")
        return value

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class DeliveryUpdateSerializer(serializers.Serializer):
    provider = serializers.ChoiceField(
        choices=DeliveryProvider.choices,
        required=False,
        help_text="Replacement provider.",
    )
    tracking_number = serializers.CharField(required=False, allow_blank=True, max_length=100)
    rider_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    rider_phone = serializers.CharField(required=False, allow_blank=True, max_length=30)
    provider_charge = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        help_text="Replacement provider charge. Cannot be lower than completed payments.",
    )
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    status = serializers.ChoiceField(
        choices=DeliveryStatus.choices,
        required=False,
        help_text="Next workflow status. Invalid transitions return 409.",
    )

    def validate_tracking_number(self, value):
        return clean_code(value, max_length=100, required=False)

    def validate_rider_name(self, value):
        return clean_plain_text(value, max_length=150, required=False)

    def validate_rider_phone(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_provider_charge(self, value):
        if Decimal(value) < 0:
            raise serializers.ValidationError("Provider charge cannot be negative.")
        return value

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class DeliveryStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=DeliveryStatus.choices,
        help_text="Target delivery status.",
    )


class DeliveryPaymentWriteSerializer(serializers.Serializer):
    amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text="Payment amount. Must be greater than zero and cannot exceed the remaining provider charge.",
    )
    method = serializers.ChoiceField(
        choices=DeliveryPaymentMethod.choices,
        help_text="cash, kpay, or aya_pay. Record Royal AYA Pay charges manually.",
    )
    status = serializers.ChoiceField(
        choices=DeliveryPaymentStatus.choices,
        required=False,
        default=DeliveryPaymentStatus.COMPLETED,
        help_text="Defaults to completed.",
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
    paid_at = serializers.DateTimeField(required=False, allow_null=True)

    def validate_amount(self, value):
        if Decimal(value) <= 0:
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value

    def validate_reference_number(self, value):
        return clean_code(value, max_length=100, required=False)

    def validate_note(self, value):
        return clean_plain_text(value, max_length=2000, required=False, allow_newlines=True)


class DeliverySuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = DeliveryDetailSerializer()


class DeliveryListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = DeliverySerializer(many=True)
    meta = serializers.DictField()


class DeliveryPaymentSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = DeliveryPaymentSerializer()


class DeliveryPaymentListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = DeliveryPaymentSerializer(many=True)
    meta = serializers.DictField()
