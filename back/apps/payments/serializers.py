from decimal import Decimal

from rest_framework import serializers

from apps.common.validators import clean_code, clean_plain_text
from apps.payments.models import Payment, PaymentMethod, PaymentStatus


class PaymentSerializer(serializers.ModelSerializer):
    order = serializers.IntegerField(source="order_id", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)

    class Meta:
        model = Payment
        fields = (
            "id",
            "order",
            "order_number",
            "amount",
            "method",
            "status",
            "reference_number",
            "note",
            "paid_at",
            "created_at",
        )
        extra_kwargs = {
            "amount": {"help_text": "Payment amount. Must be greater than zero."},
            "method": {"help_text": "cash, kpay, or aya_pay."},
            "status": {"help_text": "pending, completed, failed, or refunded."},
            "reference_number": {"help_text": "Optional provider or receipt reference."},
        }


class PaymentWriteSerializer(serializers.Serializer):
    amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text="Payment amount. Must be greater than zero and cannot exceed the remaining balance.",
    )
    method = serializers.ChoiceField(
        choices=PaymentMethod.choices,
        help_text="cash, kpay, or aya_pay.",
    )
    status = serializers.ChoiceField(
        choices=PaymentStatus.choices,
        required=False,
        default=PaymentStatus.COMPLETED,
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


class PaymentSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = PaymentSerializer()


class PaymentListSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = PaymentSerializer(many=True)
    meta = serializers.DictField()
