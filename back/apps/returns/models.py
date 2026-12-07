from django.db import models

from apps.orders.models import Order, OrderItem


class ReturnStatus(models.TextChoices):
    REQUESTED = "requested", "Requested"
    APPROVED = "approved", "Approved"
    RECEIVED = "received", "Received"
    REFUNDED = "refunded", "Refunded"
    REJECTED = "rejected", "Rejected"


class RefundMethod(models.TextChoices):
    CASH = "cash", "Cash"
    KPAY = "kpay", "KPay"
    AYA_PAY = "aya_pay", "AYA Pay"


class RefundStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    COMPLETED = "completed", "Completed"
    FAILED = "failed", "Failed"


class ReturnRequest(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name="returns",
    )
    reason = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=ReturnStatus.choices,
        default=ReturnStatus.REQUESTED,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "return_requests"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["order", "status"],
                name="return_order_status_idx",
            ),
        ]

    def __str__(self):
        return f"Return {self.pk} - {self.order.order_number}"


class ReturnItem(models.Model):
    return_request = models.ForeignKey(
        ReturnRequest,
        on_delete=models.CASCADE,
        related_name="items",
    )
    order_item = models.ForeignKey(
        OrderItem,
        on_delete=models.PROTECT,
        related_name="return_items",
    )
    quantity = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta:
        db_table = "return_items"
        constraints = [
            models.UniqueConstraint(
                fields=["return_request", "order_item"],
                name="uniq_return_request_order_item",
            ),
        ]

    def __str__(self):
        return f"{self.return_request_id} - {self.order_item_id} x {self.quantity}"


class Refund(models.Model):
    return_request = models.ForeignKey(
        ReturnRequest,
        on_delete=models.PROTECT,
        related_name="refunds",
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    method = models.CharField(max_length=20, choices=RefundMethod.choices)
    status = models.CharField(
        max_length=20,
        choices=RefundStatus.choices,
        default=RefundStatus.COMPLETED,
        db_index=True,
    )
    reference_number = models.CharField(max_length=100, blank=True)
    note = models.TextField(blank=True)
    refunded_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "refunds"
        ordering = ["-created_at"]

    def __str__(self):
        return f"Refund {self.pk} - {self.amount}"
