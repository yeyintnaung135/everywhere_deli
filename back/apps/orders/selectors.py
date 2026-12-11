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

from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment, PaymentStatus

ZERO = Decimal("0.00")
MONEY = DecimalField(max_digits=14, decimal_places=2)

PAYMENT_UNPAID = "unpaid"
PAYMENT_PARTIAL = "partial"
PAYMENT_PAID = "paid"


def annotated_orders():
    paid = Coalesce(
        Sum("payments__amount", filter=Q(payments__status=PaymentStatus.COMPLETED)),
        Value(ZERO),
        output_field=MONEY,
    )
    return (
        Order.objects.select_related("customer", "shop")
        .prefetch_related(
            Prefetch("items", queryset=OrderItem.objects.select_related("product")),
            Prefetch("payments", queryset=Payment.objects.all()),
        )
        .annotate(total_paid=paid)
        .annotate(remaining_balance=F("total_amount") - F("total_paid"))
        .annotate(
            payment_status=Case(
                When(total_paid__lte=ZERO, then=Value(PAYMENT_UNPAID)),
                When(total_paid__lt=F("total_amount"), then=Value(PAYMENT_PARTIAL)),
                default=Value(PAYMENT_PAID),
            )
        )
        .order_by("-created_at")
    )


def list_orders(
    *,
    search=None,
    status=None,
    exclude_status=None,
    payment_status=None,
    customer=None,
    shop=None,
    payment_type=None,
    fulfillment_channel=None,
):
    queryset = annotated_orders()
    if search:
        queryset = queryset.filter(
            Q(order_number__icontains=search)
            | Q(customer__name__icontains=search)
            | Q(customer__phone__icontains=search)
            | Q(customer__phone2__icontains=search)
            | Q(shop__name__icontains=search)
            | Q(note__icontains=search)
        )
    if status:
        queryset = queryset.filter(status=status)
    elif exclude_status:
        queryset = queryset.exclude(status=exclude_status)
    if customer:
        queryset = queryset.filter(customer_id=customer)
    if shop:
        queryset = queryset.filter(shop_id=shop)
    if payment_type:
        queryset = queryset.filter(payment_type=payment_type)
    if fulfillment_channel:
        queryset = queryset.filter(fulfillment_channel=fulfillment_channel)
    if payment_status:
        queryset = queryset.filter(payment_status=payment_status)
    return queryset


def get_order(order_id):
    return annotated_orders().filter(pk=order_id).first()
