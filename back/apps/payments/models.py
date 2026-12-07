
from django.db import models
from apps.orders.models import Order


class PaymentMethod(models.TextChoices):
    CASH = "cash", "Cash"
    KPAY = "kpay", "KPay"
    AYA_PAY = "aya_pay", "AYA Pay"


class PaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    COMPLETED = "completed", "Completed"
    FAILED = "failed", "Failed"
    REFUNDED = "refunded", "Refunded"


class Payment(models.Model):
    order = models.ForeignKey(
        Order,
        on_delete=models.PROTECT,
        related_name="payments",
    )

    amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
    )

    method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
    )

    status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.COMPLETED,
        db_index=True,
    )

    reference_number = models.CharField(
        max_length=100,
        blank=True,
    )

    note = models.TextField(blank=True)

    paid_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "payments"
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["order", "status"],
                name="payment_order_status_idx",
            ),
        ]

    def __str__(self):
        return f"{self.order.order_number} - {self.amount}"
