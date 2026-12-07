from django.db import models
from apps.orders.models import Order


class DeliveryProvider(models.TextChoices):
    ROYAL = "royal", "Royal"
    BIKER = "biker", "Biker"


class DeliveryStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    ASSIGNED = "assigned", "Assigned"
    PICKED_UP = "picked_up", "Picked Up"
    IN_TRANSIT = "in_transit", "In Transit"
    DELIVERED = "delivered", "Delivered"
    FAILED = "failed", "Failed"
    RETURNED = "returned", "Returned"
    CANCELLED = "cancelled", "Cancelled"


class Delivery(models.Model):
    order = models.OneToOneField(
        Order,
        on_delete=models.PROTECT,
        related_name="delivery"
    )

    provider = models.CharField(
        max_length=20,
        choices=DeliveryProvider.choices
    )

    tracking_number = models.CharField(max_length=100, blank=True)
    rider_name = models.CharField(max_length=150, blank=True)
    rider_phone = models.CharField(max_length=30, blank=True)

    # Amount payable to Royal or Biker
    provider_charge = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0
    )

    status = models.CharField(
        max_length=20,
        choices=DeliveryStatus.choices,
        default=DeliveryStatus.PENDING,
        db_index=True
    )

    note = models.TextField(blank=True)
    assigned_at = models.DateTimeField(null=True, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "deliveries"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.order.order_number} - {self.provider}"


class DeliveryPaymentMethod(models.TextChoices):
    CASH = "cash", "Cash"
    KPAY = "kpay", "KPay"
    AYA_PAY = "aya_pay", "AYA Pay"


class DeliveryPaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    COMPLETED = "completed", "Completed"
    FAILED = "failed", "Failed"


class DeliveryPayment(models.Model):
    delivery = models.ForeignKey(
        Delivery,
        on_delete=models.PROTECT,
        related_name="payments"
    )

    amount = models.DecimalField(max_digits=14, decimal_places=2)

    method = models.CharField(
        max_length=20,
        choices=DeliveryPaymentMethod.choices
    )

    status = models.CharField(
        max_length=20,
        choices=DeliveryPaymentStatus.choices,
        default=DeliveryPaymentStatus.COMPLETED
    )

    reference_number = models.CharField(max_length=100, blank=True)
    note = models.TextField(blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "delivery_payments"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.delivery.order.order_number} - {self.amount}"