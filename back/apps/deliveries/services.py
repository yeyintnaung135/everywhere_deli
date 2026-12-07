from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.exceptions import ConflictError
from apps.deliveries.models import (
    Delivery,
    DeliveryPayment,
    DeliveryPaymentStatus,
    DeliveryStatus,
)
from apps.deliveries.selectors import get_delivery
from apps.orders.models import Order, OrderStatus
from apps.orders.services import money

ZERO_GUARD = {
    DeliveryPaymentStatus.PENDING,
    DeliveryPaymentStatus.COMPLETED,
}

ALLOWED_TRANSITIONS = {
    DeliveryStatus.PENDING: {DeliveryStatus.ASSIGNED, DeliveryStatus.CANCELLED},
    DeliveryStatus.ASSIGNED: {
        DeliveryStatus.PICKED_UP,
        DeliveryStatus.FAILED,
        DeliveryStatus.CANCELLED,
    },
    DeliveryStatus.PICKED_UP: {
        DeliveryStatus.IN_TRANSIT,
        DeliveryStatus.FAILED,
        DeliveryStatus.CANCELLED,
    },
    DeliveryStatus.IN_TRANSIT: {
        DeliveryStatus.DELIVERED,
        DeliveryStatus.FAILED,
        DeliveryStatus.CANCELLED,
    },
    DeliveryStatus.FAILED: {
        DeliveryStatus.ASSIGNED,
        DeliveryStatus.RETURNED,
        DeliveryStatus.CANCELLED,
    },
    DeliveryStatus.DELIVERED: set(),
    DeliveryStatus.RETURNED: set(),
    DeliveryStatus.CANCELLED: set(),
}

EDITABLE_STATUSES = {
    DeliveryStatus.PENDING,
    DeliveryStatus.ASSIGNED,
    DeliveryStatus.PICKED_UP,
    DeliveryStatus.IN_TRANSIT,
    DeliveryStatus.FAILED,
}

CANCELABLE_STATUSES = {
    DeliveryStatus.PENDING,
    DeliveryStatus.ASSIGNED,
    DeliveryStatus.PICKED_UP,
    DeliveryStatus.IN_TRANSIT,
    DeliveryStatus.FAILED,
}

CREATE_STATUSES = {DeliveryStatus.PENDING, DeliveryStatus.ASSIGNED}


def completed_paid_amount(delivery):
    total = money(0)
    for payment in delivery.payments.all():
        if payment.status == DeliveryPaymentStatus.COMPLETED:
            total += money(payment.amount)
    return money(total)


def remaining_charge(delivery):
    return money(delivery.provider_charge) - completed_paid_amount(delivery)


def _order_instance(order):
    if isinstance(order, Order):
        return order
    instance = Order.objects.filter(pk=order).first()
    if instance is None:
        raise ValidationError({"order": ["Order not found."]})
    return instance


def _assert_order_open(order):
    if order.status == OrderStatus.CANCELLED:
        raise ConflictError("Deliveries cannot be changed for a cancelled order.")


def _assert_editable(delivery):
    if delivery.status not in EDITABLE_STATUSES:
        raise ConflictError(
            "Delivery assignment, rider, tracking, and provider charge can only be changed before the delivery is closed."
        )


def apply_status_transition(delivery, new_status):
    if new_status == delivery.status:
        return delivery
    allowed = ALLOWED_TRANSITIONS.get(delivery.status, set())
    if new_status not in allowed:
        raise ConflictError(
            f"Cannot change delivery status from {delivery.status} to {new_status}."
        )
    if new_status != DeliveryStatus.CANCELLED:
        _assert_order_open(delivery.order)

    update_fields = ["status", "updated_at"]
    delivery.status = new_status
    if new_status == DeliveryStatus.ASSIGNED and delivery.assigned_at is None:
        delivery.assigned_at = timezone.now()
        update_fields.append("assigned_at")
    if new_status == DeliveryStatus.DELIVERED:
        delivery.delivered_at = timezone.now()
        update_fields.append("delivered_at")
    delivery.save(update_fields=update_fields)
    return delivery


@transaction.atomic
def create_delivery(
    *,
    order,
    provider,
    tracking_number="",
    rider_name="",
    rider_phone="",
    provider_charge=0,
    note="",
    status=DeliveryStatus.PENDING,
):
    order = Order.objects.select_for_update().get(pk=_order_instance(order).pk)
    _assert_order_open(order)
    if Delivery.objects.filter(order=order).exists():
        raise ConflictError("This order already has a delivery.")

    provider_charge = money(provider_charge or 0)
    if provider_charge < 0:
        raise ValidationError({"provider_charge": ["Provider charge cannot be negative."]})

    status = status or DeliveryStatus.PENDING
    if status not in CREATE_STATUSES:
        raise ConflictError("New deliveries can only start as pending or assigned.")

    assigned_at = timezone.now() if status == DeliveryStatus.ASSIGNED else None
    delivery = Delivery.objects.create(
        order=order,
        provider=provider,
        tracking_number=tracking_number or "",
        rider_name=rider_name or "",
        rider_phone=rider_phone or "",
        provider_charge=provider_charge,
        status=status,
        note=note or "",
        assigned_at=assigned_at,
    )
    return get_delivery(delivery.id)


@transaction.atomic
def update_delivery(delivery, **fields):
    delivery = (
        Delivery.objects.select_for_update()
        .select_related("order")
        .prefetch_related("payments")
        .get(pk=delivery.pk)
    )
    next_status = fields.pop("status", None)
    wants_edit = any(
        key in fields
        for key in (
            "provider",
            "tracking_number",
            "rider_name",
            "rider_phone",
            "provider_charge",
            "note",
        )
    )
    if wants_edit:
        _assert_editable(delivery)
        _assert_order_open(delivery.order)

    if "provider" in fields:
        delivery.provider = fields["provider"]
    if "tracking_number" in fields:
        delivery.tracking_number = fields["tracking_number"] or ""
    if "rider_name" in fields:
        delivery.rider_name = fields["rider_name"] or ""
    if "rider_phone" in fields:
        delivery.rider_phone = fields["rider_phone"] or ""
    if "note" in fields:
        delivery.note = fields["note"] or ""
    if "provider_charge" in fields:
        provider_charge = money(fields["provider_charge"])
        if provider_charge < 0:
            raise ValidationError(
                {"provider_charge": ["Provider charge cannot be negative."]}
            )
        paid = completed_paid_amount(delivery)
        if provider_charge < paid:
            raise ConflictError(
                "Provider charge cannot be lower than completed provider payments already recorded."
            )
        delivery.provider_charge = provider_charge

    delivery.save()
    if next_status is not None:
        apply_status_transition(delivery, next_status)
    elif (
        delivery.status == DeliveryStatus.PENDING
        and (delivery.rider_name or delivery.tracking_number)
    ):
        apply_status_transition(delivery, DeliveryStatus.ASSIGNED)
    return get_delivery(delivery.id)


@transaction.atomic
def change_delivery_status(delivery, status):
    delivery = Delivery.objects.select_for_update().select_related("order").get(pk=delivery.pk)
    apply_status_transition(delivery, status)
    return get_delivery(delivery.id)


@transaction.atomic
def cancel_delivery(delivery):
    delivery = Delivery.objects.select_for_update().select_related("order").get(pk=delivery.pk)
    if delivery.status not in CANCELABLE_STATUSES:
        raise ConflictError(
            "Deliveries can only be cancelled from pending, assigned, picked up, in transit, or failed."
        )
    apply_status_transition(delivery, DeliveryStatus.CANCELLED)
    return get_delivery(delivery.id)


@transaction.atomic
def create_delivery_payment(
    delivery,
    *,
    amount,
    method,
    status=DeliveryPaymentStatus.COMPLETED,
    reference_number="",
    note="",
    paid_at=None,
):
    delivery = (
        Delivery.objects.select_for_update()
        .select_related("order")
        .prefetch_related("payments")
        .get(pk=delivery.pk)
    )
    if delivery.status == DeliveryStatus.CANCELLED:
        raise ConflictError("Provider payments cannot be recorded for a cancelled delivery.")
    if delivery.status == DeliveryStatus.RETURNED:
        raise ConflictError("Provider payments cannot be recorded for a returned delivery.")

    amount = money(amount)
    if amount <= 0:
        raise ValidationError({"amount": ["Amount must be greater than zero."]})

    remaining = remaining_charge(delivery)
    if status in ZERO_GUARD and amount > remaining:
        raise ConflictError("Payment amount exceeds the remaining provider charge.")

    if status == DeliveryPaymentStatus.COMPLETED and paid_at is None:
        paid_at = timezone.now()

    return DeliveryPayment.objects.create(
        delivery=delivery,
        amount=amount,
        method=method,
        status=status,
        reference_number=reference_number or "",
        note=note or "",
        paid_at=paid_at,
    )
