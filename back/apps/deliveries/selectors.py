from decimal import Decimal

from django.db.models import (
    Case,
    DecimalField,
    F,
    Prefetch,
    Q,
    Sum,
    Value,
    When,
)
from django.db.models.functions import Coalesce

from apps.deliveries.models import Delivery, DeliveryPayment, DeliveryPaymentStatus

ZERO = Decimal("0.00")
MONEY = DecimalField(max_digits=14, decimal_places=2)

PAYMENT_UNPAID = "unpaid"
PAYMENT_PARTIAL = "partial"
PAYMENT_PAID = "paid"


def annotated_deliveries():
    paid = Coalesce(
        Sum(
            "payments__amount",
            filter=Q(payments__status=DeliveryPaymentStatus.COMPLETED),
        ),
        Value(ZERO),
        output_field=MONEY,
    )
    return (
        Delivery.objects.select_related("order", "order__customer")
        .prefetch_related(
            Prefetch("payments", queryset=DeliveryPayment.objects.all()),
        )
        .annotate(total_paid=paid)
        .annotate(remaining_charge=F("provider_charge") - F("total_paid"))
        .annotate(
            payment_status=Case(
                When(total_paid__lte=ZERO, then=Value(PAYMENT_UNPAID)),
                When(total_paid__lt=F("provider_charge"), then=Value(PAYMENT_PARTIAL)),
                default=Value(PAYMENT_PAID),
            )
        )
        .order_by("-created_at")
    )


def list_deliveries(
    *,
    search=None,
    status=None,
    provider=None,
    order=None,
    payment_status=None,
):
    queryset = annotated_deliveries()
    if search:
        queryset = queryset.filter(
            Q(tracking_number__icontains=search)
            | Q(rider_name__icontains=search)
            | Q(rider_phone__icontains=search)
            | Q(note__icontains=search)
            | Q(order__order_number__icontains=search)
            | Q(order__customer__name__icontains=search)
            | Q(order__customer__phone__icontains=search)
        )
    if status:
        queryset = queryset.filter(status=status)
    if provider:
        queryset = queryset.filter(provider=provider)
    if order:
        queryset = queryset.filter(order_id=order)
    if payment_status:
        queryset = queryset.filter(payment_status=payment_status)
    return queryset


def get_delivery(delivery_id):
    return annotated_deliveries().filter(pk=delivery_id).first()


def list_delivery_payments_for(delivery):
    return DeliveryPayment.objects.filter(delivery=delivery).select_related(
        "delivery",
        "delivery__order",
    )


def list_delivery_payments(*, search=None, delivery=None, method=None, status=None):
    queryset = DeliveryPayment.objects.select_related(
        "delivery",
        "delivery__order",
        "delivery__order__customer",
    )
    if search:
        queryset = queryset.filter(
            Q(reference_number__icontains=search)
            | Q(note__icontains=search)
            | Q(delivery__order__order_number__icontains=search)
            | Q(delivery__tracking_number__icontains=search)
            | Q(delivery__order__customer__name__icontains=search)
        )
    if delivery:
        queryset = queryset.filter(delivery_id=delivery)
    if method:
        queryset = queryset.filter(method=method)
    if status:
        queryset = queryset.filter(status=status)
    return queryset


def get_delivery_payment(payment_id):
    return (
        DeliveryPayment.objects.select_related(
            "delivery",
            "delivery__order",
            "delivery__order__customer",
        )
        .filter(pk=payment_id)
        .first()
    )
