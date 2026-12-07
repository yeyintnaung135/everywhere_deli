from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.exceptions import ConflictError
from apps.orders.models import Order, OrderItem, OrderStatus
from apps.orders.services import money
from apps.returns.models import (
    Refund,
    RefundStatus,
    ReturnItem,
    ReturnRequest,
    ReturnStatus,
)
from apps.returns.selectors import get_return_request

ZERO = Decimal("0.00")

ALLOWED_TRANSITIONS = {
    ReturnStatus.REQUESTED: {ReturnStatus.APPROVED, ReturnStatus.REJECTED},
    ReturnStatus.APPROVED: {ReturnStatus.RECEIVED},
    ReturnStatus.RECEIVED: set(),
    ReturnStatus.REFUNDED: set(),
    ReturnStatus.REJECTED: set(),
}

OPEN_STATUSES = {
    ReturnStatus.REQUESTED,
    ReturnStatus.APPROVED,
    ReturnStatus.RECEIVED,
}

QUANTITY_RESERVED_STATUSES = {
    ReturnStatus.REQUESTED,
    ReturnStatus.APPROVED,
    ReturnStatus.RECEIVED,
    ReturnStatus.REFUNDED,
}

RETURNABLE_ORDER_STATUSES = {
    OrderStatus.SHIPPING,
    OrderStatus.COMPLETED,
}

EDITABLE_STATUSES = {ReturnStatus.REQUESTED}


def reserved_quantity(order_item, *, exclude_return_id=None):
    queryset = ReturnItem.objects.filter(
        order_item=order_item,
        return_request__status__in=QUANTITY_RESERVED_STATUSES,
    )
    if exclude_return_id is not None:
        queryset = queryset.exclude(return_request_id=exclude_return_id)
    total = queryset.aggregate(total=Sum("quantity"))["total"]
    return money(total or ZERO)


def remaining_returnable_quantity(order_item, *, exclude_return_id=None):
    return money(order_item.quantity) - reserved_quantity(
        order_item,
        exclude_return_id=exclude_return_id,
    )


def return_items_value(return_request):
    total = ZERO
    for item in return_request.items.select_related("order_item"):
        total += money(item.quantity) * money(item.order_item.unit_price)
    return money(total)


def completed_refund_amount(return_request):
    total = ZERO
    for refund in return_request.refunds.all():
        if refund.status == RefundStatus.COMPLETED:
            total += money(refund.amount)
    return money(total)


def _order_instance(order):
    if isinstance(order, Order):
        return order
    instance = Order.objects.filter(pk=order).first()
    if instance is None:
        raise ValidationError({"order": ["Order not found."]})
    return instance


def _assert_order_returnable(order):
    if order.status == OrderStatus.CANCELLED:
        raise ConflictError("Returns cannot be created for a cancelled order.")
    if order.status not in RETURNABLE_ORDER_STATUSES:
        raise ConflictError(
            "Returns can only be created for orders that are shipping or completed."
        )


def _validate_return_items(order, items, *, exclude_return_id=None):
    if not items:
        raise ValidationError({"items": ["At least one return item is required."]})

    seen = set()
    normalized = []
    for index, raw in enumerate(items):
        order_item = raw["order_item"]
        if not isinstance(order_item, OrderItem):
            order_item = OrderItem.objects.filter(pk=order_item).first()
            if order_item is None:
                raise ValidationError(
                    {"items": {str(index): {"order_item": ["Order item not found."]}}}
                )
        if order_item.order_id != order.id:
            raise ValidationError(
                {
                    "items": {
                        str(index): {
                            "order_item": ["Order item does not belong to this order."]
                        }
                    }
                }
            )
        if order_item.id in seen:
            raise ValidationError(
                {
                    "items": {
                        str(index): {
                            "order_item": ["Duplicate order item in return request."]
                        }
                    }
                }
            )
        seen.add(order_item.id)

        quantity = money(raw["quantity"])
        if quantity <= 0:
            raise ValidationError(
                {"items": {str(index): {"quantity": ["Quantity must be greater than zero."]}}}
            )

        open_exists = ReturnItem.objects.filter(
            order_item=order_item,
            return_request__status__in=OPEN_STATUSES,
        )
        if exclude_return_id is not None:
            open_exists = open_exists.exclude(return_request_id=exclude_return_id)
        if open_exists.exists():
            raise ConflictError(
                "An open return already exists for this order item."
            )

        remaining = remaining_returnable_quantity(
            order_item,
            exclude_return_id=exclude_return_id,
        )
        if quantity > remaining:
            raise ConflictError(
                "Returned quantity cannot exceed the remaining unreturned order-item quantity."
            )

        normalized.append({"order_item": order_item, "quantity": quantity})
    return normalized


def apply_status_transition(return_request, new_status):
    if new_status == return_request.status:
        return return_request
    allowed = ALLOWED_TRANSITIONS.get(return_request.status, set())
    if new_status not in allowed:
        raise ConflictError(
            f"Cannot change return status from {return_request.status} to {new_status}."
        )
    return_request.status = new_status
    return_request.save(update_fields=["status", "updated_at"])
    return return_request


@transaction.atomic
def create_return_request(*, order, reason, items):
    order = Order.objects.select_for_update().get(pk=_order_instance(order).pk)
    _assert_order_returnable(order)
    normalized = _validate_return_items(order, items)

    reason = (reason or "").strip()
    if not reason:
        raise ValidationError({"reason": ["Reason is required."]})

    return_request = ReturnRequest.objects.create(
        order=order,
        reason=reason,
        status=ReturnStatus.REQUESTED,
    )
    ReturnItem.objects.bulk_create(
        [
            ReturnItem(
                return_request=return_request,
                order_item=item["order_item"],
                quantity=item["quantity"],
            )
            for item in normalized
        ]
    )
    return get_return_request(return_request.id)


@transaction.atomic
def update_return_request(return_request, **fields):
    return_request = (
        ReturnRequest.objects.select_for_update()
        .select_related("order")
        .prefetch_related("items", "refunds")
        .get(pk=return_request.pk)
    )
    if return_request.status not in EDITABLE_STATUSES:
        raise ConflictError("Only requested returns can be updated.")

    if "reason" in fields:
        reason = (fields["reason"] or "").strip()
        if not reason:
            raise ValidationError({"reason": ["Reason is required."]})
        return_request.reason = reason

    if "items" in fields:
        normalized = _validate_return_items(
            return_request.order,
            fields["items"],
            exclude_return_id=return_request.id,
        )
        return_request.items.all().delete()
        ReturnItem.objects.bulk_create(
            [
                ReturnItem(
                    return_request=return_request,
                    order_item=item["order_item"],
                    quantity=item["quantity"],
                )
                for item in normalized
            ]
        )

    return_request.save()
    return get_return_request(return_request.id)


@transaction.atomic
def change_return_status(return_request, status):
    return_request = ReturnRequest.objects.select_for_update().get(pk=return_request.pk)
    if status == ReturnStatus.REFUNDED:
        raise ConflictError(
            "Mark returns as refunded by recording a refund, not by changing status directly."
        )
    apply_status_transition(return_request, status)
    return get_return_request(return_request.id)


@transaction.atomic
def reject_return_request(return_request):
    return change_return_status(return_request, ReturnStatus.REJECTED)


@transaction.atomic
def create_refund(
    return_request,
    *,
    amount,
    method,
    status=RefundStatus.COMPLETED,
    reference_number="",
    note="",
    refunded_at=None,
):
    return_request = (
        ReturnRequest.objects.select_for_update()
        .prefetch_related("items__order_item", "refunds")
        .get(pk=return_request.pk)
    )
    if return_request.status != ReturnStatus.RECEIVED:
        raise ConflictError("Refunds can only be recorded for received returns.")

    amount = money(amount)
    if amount <= 0:
        raise ValidationError({"amount": ["Amount must be greater than zero."]})

    max_refundable = return_items_value(return_request) - completed_refund_amount(
        return_request
    )
    if status in {RefundStatus.PENDING, RefundStatus.COMPLETED} and amount > max_refundable:
        raise ConflictError("Refund amount exceeds the remaining refundable return value.")

    if status == RefundStatus.COMPLETED and refunded_at is None:
        refunded_at = timezone.now()

    refund = Refund.objects.create(
        return_request=return_request,
        amount=amount,
        method=method,
        status=status,
        reference_number=reference_number or "",
        note=note or "",
        refunded_at=refunded_at,
    )

    if status == RefundStatus.COMPLETED:
        return_request.status = ReturnStatus.REFUNDED
        return_request.save(update_fields=["status", "updated_at"])

    return refund
