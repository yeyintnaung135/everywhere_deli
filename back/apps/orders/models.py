from django.db import models

from apps.customers.models import Customer
from apps.products.models import Product
from apps.shops.models import Shop


class OrderStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    CONFIRMED = "confirmed", "Confirmed"
    PROCESSING = "processing", "Processing"
    SHIPPING = "shipping", "Shipping"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class OrderPaymentType(models.TextChoices):
    CASH_PAID = "cash_paid", "Cash Paid"
    DELI_CHGS_ONLY = "deli_chgs_only", "Deli Chgs Only"
    PACKAGE_ONLY = "package_only", "Package Only"


class FulfillmentChannel(models.TextChoices):
    DELIVERY = "delivery", "Delivery"
    ROYAL = "royal", "Royal"
    FREELANCE = "freelance", "Freelance"
    GATE = "gate", "Gate"
    NOT_DELIVERY = "not_delivery", "Not Delivery"
    RETURN = "return", "Return"


class Order(models.Model):
    order_number = models.CharField(
        max_length=30,
        unique=True,
        db_index=True,
    )

    shop = models.ForeignKey(
        Shop,
        on_delete=models.PROTECT,
        related_name="orders",
        null=True,
        blank=True,
    )

    customer = models.ForeignKey(
        Customer,
        on_delete=models.PROTECT,
        related_name="orders",
    )

    pickup_date = models.DateField(null=True, blank=True)
    delivery_date = models.DateField(
        null=True,
        blank=True,
        help_text="Required when fulfillment channel is Delivery.",
    )

    status = models.CharField(
        max_length=20,
        choices=OrderStatus.choices,
        default=OrderStatus.PENDING,
        db_index=True,
    )

    payment_type = models.CharField(
        max_length=20,
        choices=OrderPaymentType.choices,
        default=OrderPaymentType.CASH_PAID,
        db_index=True,
    )

    fulfillment_channel = models.CharField(
        max_length=20,
        choices=FulfillmentChannel.choices,
        default=FulfillmentChannel.DELIVERY,
        db_index=True,
    )

    original_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        help_text="COD / goods amount payable back to the shop.",
    )

    subtotal = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    discount_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    delivery_fee = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    total_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        help_text="Amount to collect from the receiver.",
    )

    other_receivable = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    other_payable = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    cash_receive = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    cash_received_from_royal = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    royal_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    royal_receive_date = models.DateField(null=True, blank=True)
    royal_payment_status = models.CharField(max_length=30, blank=True)
    royal_receive_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )
    cash_paid_at = models.DateField(null=True, blank=True)
    cash_paid_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
    )

    note = models.TextField(blank=True)

    parcel_photo = models.ImageField(
        upload_to="orders/parcels/",
        blank=True,
        null=True,
        help_text="Optional parcel photo (JPEG, PNG, or WebP).",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "orders"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["status", "created_at"],
                name="order_status_date_idx",
            ),
        ]

    def __str__(self):
        return self.order_number


class OrderItem(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )

    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="order_items",
    )

    product_name = models.CharField(max_length=200)

    quantity = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    unit_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
    )

    subtotal = models.DecimalField(
        max_digits=14,
        decimal_places=2,
    )

    class Meta:
        db_table = "order_items"

    def __str__(self):
        return f"{self.order.order_number} - {self.product_name}"
