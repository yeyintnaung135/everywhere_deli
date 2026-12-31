from decimal import Decimal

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
from apps.orders.models import (
    FulfillmentChannel,
    Order,
    OrderItem,
    OrderPaymentType,
    OrderStatus,
)
from apps.orders.selectors import PAYMENT_PAID, PAYMENT_PARTIAL, PAYMENT_UNPAID
from apps.orders.parcel_photo import validate_parcel_photo_file
from apps.orders.services import resolve_order_customer
from apps.payments.models import Payment
from apps.products.models import Product
from apps.shops.models import Shop

PAYMENT_STATUS_CHOICES = (
    (PAYMENT_UNPAID, "Unpaid"),
    (PAYMENT_PARTIAL, "Partial"),
    (PAYMENT_PAID, "Paid"),
)

DELIVERY_DATE_REQUIRED = "Delivery date is required when channel is Delivery."


def _ensure_delivery_date_for_channel(channel, delivery_date):
    if channel == FulfillmentChannel.DELIVERY and delivery_date is None:
        raise serializers.ValidationError({"delivery_date": [DELIVERY_DATE_REQUIRED]})


def _canonical_receiver_location(city, township, *, city_field, township_field):
    city_value = (city or "").strip() or DEFAULT_LOCATION
    township_value = (township or "").strip() or DEFAULT_LOCATION
    canonical_city = canonicalize_city(city_value)
    if not canonical_city:
        raise serializers.ValidationError({city_field: [INVALID_CITY]})
    canonical_township = canonicalize_township(canonical_city, township_value)
    if not canonical_township:
        raise serializers.ValidationError({township_field: [INVALID_TOWNSHIP]})
    return canonical_city, canonical_township


class OrderCustomerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ("id", "name", "phone", "phone2", "address", "city", "township", "is_active")


class OrderShopSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shop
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
        help_text="Product id to add to the order. Optional for courier jobs.",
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
    shop = OrderShopSerializer(read_only=True)
    customer = OrderCustomerSerializer(read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    parcel_photo = serializers.SerializerMethodField(
        help_text="Absolute URL of the parcel photo, or null.",
    )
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
            "shop",
            "customer",
            "pickup_date",
            "delivery_date",
            "status",
            "payment_type",
            "fulfillment_channel",
            "items",
            "original_amount",
            "subtotal",
            "discount_amount",
            "delivery_fee",
            "total_amount",
            "other_receivable",
            "other_payable",
            "cash_receive",
            "cash_received_from_royal",
            "royal_amount",
            "royal_receive_date",
            "royal_payment_status",
            "royal_receive_amount",
            "cash_paid_at",
            "cash_paid_amount",
            "total_paid",
            "remaining_balance",
            "payment_status",
            "note",
            "parcel_photo",
            "created_at",
            "updated_at",
        )
        extra_kwargs = {
            "order_number": {"help_text": "Server-generated unique order number."},
            "status": {"help_text": "Order workflow status."},
            "original_amount": {"help_text": "COD / goods amount payable back to the shop."},
            "subtotal": {"help_text": "Legacy item subtotal or original amount for courier jobs."},
            "discount_amount": {"help_text": "Discount applied to the subtotal/original amount."},
            "delivery_fee": {"help_text": "Delivery charges."},
            "total_amount": {"help_text": "Amount to collect from the receiver."},
        }

    def get_parcel_photo(self, obj):
        if not obj.parcel_photo:
            return None
        request = self.context.get("request")
        url = obj.parcel_photo.url
        if request is not None:
            return request.build_absolute_uri(url)
        return url


class OrderParcelPhotoSerializer(serializers.Serializer):
    parcel_photo = serializers.ImageField(
        help_text="Parcel photo file. JPEG, PNG, or WebP only. Max 5MB.",
    )

    def validate_parcel_photo(self, value):
        return validate_parcel_photo_file(value)


class OrderDetailSerializer(OrderSerializer):
    payments = OrderPaymentSummarySerializer(many=True, read_only=True)

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + ("payments",)


class OrderCreateSerializer(serializers.Serializer):
    shop = serializers.PrimaryKeyRelatedField(
        queryset=Shop.objects.all(),
        help_text="Shop / OS id (sender).",
    )
    customer = serializers.PrimaryKeyRelatedField(
        queryset=Customer.objects.all(),
        required=False,
        allow_null=True,
        help_text="Receiver customer id. Optional when receiver_name + receiver_phone are sent.",
    )
    receiver_name = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=150,
        help_text="Typed receiver name. Used with receiver_phone when customer id is omitted.",
    )
    receiver_phone = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=30,
        help_text="Typed receiver phone 1. Used with receiver_name when customer id is omitted.",
    )
    receiver_phone2 = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=30,
        help_text="Optional typed receiver phone 2. Saved on the customer when resolving by phone 1.",
    )
    receiver_address = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
        help_text="Optional typed receiver address. Saved on the customer when resolving by phone 1.",
    )
    receiver_city = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=100,
        help_text="Optional typed receiver city. Saved on the customer. Defaults to Yangon for new customers.",
    )
    receiver_township = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=100,
        help_text="Optional typed receiver township. Saved on the customer. Defaults to Yangon for new customers.",
    )
    pickup_date = serializers.DateField(
        required=False,
        allow_null=True,
        help_text="Pickup date for the delivery job.",
    )
    delivery_date = serializers.DateField(
        required=False,
        allow_null=True,
        help_text="Delivery date. Required when fulfillment_channel is delivery.",
    )
    items = OrderItemWriteSerializer(
        many=True,
        required=False,
        help_text="Optional legacy product line items. Omit for courier COD jobs.",
    )
    original_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        default=Decimal("0.00"),
        help_text="COD / goods amount. Used when items are omitted.",
    )
    discount_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        default=Decimal("0.00"),
        help_text="Optional discount.",
    )
    delivery_fee = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        default=Decimal("0.00"),
        help_text="Delivery charges.",
    )
    total_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        required=False,
        allow_null=True,
        help_text="Collected amount. Defaults to original_amount + delivery_fee - discount.",
    )
    payment_type = serializers.ChoiceField(
        choices=OrderPaymentType.choices,
        required=False,
        default=OrderPaymentType.CASH_PAID,
    )
    fulfillment_channel = serializers.ChoiceField(
        choices=FulfillmentChannel.choices,
        required=False,
        default=FulfillmentChannel.DELIVERY,
    )
    note = serializers.CharField(
        required=False,
        allow_blank=True,
        default="",
        max_length=2000,
    )
    other_receivable = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )
    other_payable = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )
    cash_receive = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )
    cash_received_from_royal = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )
    royal_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )
    royal_receive_date = serializers.DateField(required=False, allow_null=True)
    royal_payment_status = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=30
    )
    royal_receive_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )
    cash_paid_at = serializers.DateField(required=False, allow_null=True)
    cash_paid_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, default=Decimal("0.00")
    )

    def validate_items(self, value):
        if value is not None and len(value) == 0:
            raise serializers.ValidationError(
                "Omit items for courier jobs, or provide at least one item."
            )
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

    def validate_receiver_name(self, value):
        return clean_plain_text(value, max_length=150, required=False)

    def validate_receiver_phone(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_receiver_phone2(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_receiver_address(self, value):
        return clean_plain_text(
            value, max_length=2000, required=False, allow_newlines=True
        )

    def validate_receiver_city(self, value):
        return clean_plain_text(value, max_length=100, required=False)

    def validate_receiver_township(self, value):
        return clean_plain_text(value, max_length=100, required=False)

    def validate(self, attrs):
        customer = attrs.get("customer")
        receiver_name = attrs.pop("receiver_name", "") or ""
        receiver_phone = attrs.pop("receiver_phone", "") or ""
        receiver_phone2 = attrs.pop("receiver_phone2", "") or ""
        receiver_address = attrs.pop("receiver_address", "") or ""
        receiver_city = attrs.pop("receiver_city", "") or ""
        receiver_township = attrs.pop("receiver_township", "") or ""

        if customer is None and not (receiver_name and receiver_phone):
            raise serializers.ValidationError(
                {
                    "customer": [
                        "Provide a customer id, or receiver_name and receiver_phone."
                    ]
                }
            )

        if customer is None or receiver_city or receiver_township:
            receiver_city, receiver_township = _canonical_receiver_location(
                receiver_city,
                receiver_township,
                city_field="receiver_city",
                township_field="receiver_township",
            )

        attrs["customer"] = resolve_order_customer(
            customer=customer,
            receiver_name=receiver_name,
            receiver_phone=receiver_phone,
            receiver_phone2=receiver_phone2,
            receiver_address=receiver_address,
            receiver_city=receiver_city,
            receiver_township=receiver_township,
        )
        channel = attrs.get("fulfillment_channel", FulfillmentChannel.DELIVERY)
        _ensure_delivery_date_for_channel(channel, attrs.get("delivery_date"))
        return attrs


class OrderUpdateSerializer(serializers.Serializer):
    shop = serializers.PrimaryKeyRelatedField(
        queryset=Shop.objects.all(),
        required=False,
        help_text="Replacement shop id.",
    )
    customer = serializers.PrimaryKeyRelatedField(
        queryset=Customer.objects.all(),
        required=False,
        help_text="Replacement receiver customer id.",
    )
    receiver_name = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=150,
        help_text="Typed receiver name. Resolves/updates customer by phone.",
    )
    receiver_phone = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=30,
        help_text="Typed receiver phone 1.",
    )
    receiver_phone2 = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=30,
        help_text="Optional receiver phone 2.",
    )
    receiver_address = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=2000,
        help_text="Optional receiver address.",
    )
    receiver_city = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=100,
        help_text="Optional receiver city.",
    )
    receiver_township = serializers.CharField(
        required=False,
        allow_blank=True,
        max_length=100,
        help_text="Optional receiver township.",
    )
    pickup_date = serializers.DateField(required=False, allow_null=True)
    delivery_date = serializers.DateField(
        required=False,
        allow_null=True,
        help_text="Delivery date. Required when fulfillment_channel is delivery.",
    )
    items = OrderItemWriteSerializer(
        many=True,
        required=False,
        help_text="Replacement line items.",
    )
    original_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    discount_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    delivery_fee = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    total_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    payment_type = serializers.ChoiceField(
        choices=OrderPaymentType.choices, required=False
    )
    fulfillment_channel = serializers.ChoiceField(
        choices=FulfillmentChannel.choices, required=False
    )
    note = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    status = serializers.ChoiceField(
        choices=OrderStatus.choices,
        required=False,
        help_text="Target order status. Any valid status is allowed.",
    )
    other_receivable = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    other_payable = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    cash_receive = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    cash_received_from_royal = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    royal_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    royal_receive_date = serializers.DateField(required=False, allow_null=True)
    royal_payment_status = serializers.CharField(
        required=False, allow_blank=True, max_length=30
    )
    royal_receive_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
    )
    cash_paid_at = serializers.DateField(required=False, allow_null=True)
    cash_paid_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False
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

    def validate_receiver_name(self, value):
        return clean_plain_text(value, max_length=150, required=False)

    def validate_receiver_phone(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_receiver_phone2(self, value):
        return clean_phone(value, max_length=30, required=False)

    def validate_receiver_address(self, value):
        return clean_plain_text(
            value, max_length=2000, required=False, allow_newlines=True
        )

    def validate_receiver_city(self, value):
        return clean_plain_text(value, max_length=100, required=False)

    def validate_receiver_township(self, value):
        return clean_plain_text(value, max_length=100, required=False)

    def validate(self, attrs):
        has_receiver = any(
            key in attrs
            for key in (
                "receiver_name",
                "receiver_phone",
                "receiver_phone2",
                "receiver_address",
                "receiver_city",
                "receiver_township",
            )
        )
        if has_receiver:
            name = attrs.get("receiver_name") or ""
            phone = attrs.get("receiver_phone") or ""
            if not name or not phone:
                raise serializers.ValidationError(
                    {
                        "receiver_phone": [
                            "receiver_name and receiver_phone are required when updating receiver."
                        ]
                    }
                )

            receiver_city, receiver_township = _canonical_receiver_location(
                attrs.get("receiver_city") or "",
                attrs.get("receiver_township") or "",
                city_field="receiver_city",
                township_field="receiver_township",
            )
            attrs["customer"] = resolve_order_customer(
                customer=None,
                receiver_name=name,
                receiver_phone=phone,
                receiver_phone2=attrs.get("receiver_phone2") or "",
                receiver_address=attrs.get("receiver_address") or "",
                receiver_city=receiver_city,
                receiver_township=receiver_township,
            )
            attrs.pop("receiver_name", None)
            attrs.pop("receiver_phone", None)
            attrs.pop("receiver_phone2", None)
            attrs.pop("receiver_address", None)
            attrs.pop("receiver_city", None)
            attrs.pop("receiver_township", None)

        order = self.context.get("order")
        channel = attrs.get(
            "fulfillment_channel",
            getattr(order, "fulfillment_channel", FulfillmentChannel.DELIVERY),
        )
        if "delivery_date" in attrs:
            delivery_date = attrs.get("delivery_date")
        else:
            delivery_date = getattr(order, "delivery_date", None)
        _ensure_delivery_date_for_channel(channel, delivery_date)
        return attrs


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


class OrderStatsSerializer(serializers.Serializer):
    total_revenue = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text="Sum of delivery fees for orders paid with completed Cash payments.",
    )
    outstanding_debt = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text=(
            "Sum of original amounts for non-cancelled orders with no shop "
            "settlement date (cash_paid_at)."
        ),
    )
    total_collect_amount = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text=(
            "Sum of collect amounts (total_amount) for all non-cancelled orders."
        ),
    )
    total_royal_charges = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        help_text=(
            "Sum of royal_amount for non-cancelled royal-channel orders."
        ),
    )


class OrderStatsSuccessSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    data = OrderStatsSerializer()
