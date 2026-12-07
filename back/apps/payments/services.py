from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.exceptions import ConflictError
from apps.orders.models import Order, OrderStatus
from apps.orders.services import money, remaining_balance
from apps.payments.models import Payment, PaymentStatus

ZERO_GUARD = {"pending", "completed"}


@transaction.atomic
def create_payment(
    order,
    *,
    amount,
    method,
    status=PaymentStatus.COMPLETED,
    reference_number="",
    note="",
    paid_at=None,
):
    order = Order.objects.select_for_update().prefetch_related("payments").get(pk=order.pk)
    if order.status == OrderStatus.CANCELLED:
        raise ConflictError("Payments cannot be recorded for a cancelled order.")

    amount = money(amount)
    if amount <= 0:
        raise ValidationError({"amount": ["Amount must be greater than zero."]})

    remaining = remaining_balance(order)
    if status in ZERO_GUARD and amount > remaining:
        raise ConflictError("Payment amount exceeds the remaining balance.")

    if status == PaymentStatus.COMPLETED and paid_at is None:
        paid_at = timezone.now()

    payment = Payment.objects.create(
        order=order,
        amount=amount,
        method=method,
        status=status,
        reference_number=reference_number or "",
        note=note or "",
        paid_at=paid_at,
    )
    return payment
