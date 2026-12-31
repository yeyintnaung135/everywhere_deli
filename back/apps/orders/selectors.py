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

from apps.orders.models import FulfillmentChannel, Order, OrderItem, OrderStatus
from apps.payments.models import Payment, PaymentMethod, PaymentStatus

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


def _filter_created_range(queryset, *, created_from=None, created_to=None):
    if created_from is not None:
        queryset = queryset.filter(created_at__date__gte=created_from)
    if created_to is not None:
        queryset = queryset.filter(created_at__date__lte=created_to)
    return queryset


def cash_delivery_revenue(*, created_from=None, created_to=None):
    """
    Total Revenue: sum of delivery fees for non-cancelled orders that have
    at least one completed Cash payment.
    """
    order_ids = (
        _filter_created_range(
            Order.objects.filter(
                ~Q(status=OrderStatus.CANCELLED),
                payments__status=PaymentStatus.COMPLETED,
                payments__method=PaymentMethod.CASH,
            ),
            created_from=created_from,
            created_to=created_to,
        )
        .values_list("id", flat=True)
        .distinct()
    )
    total = Order.objects.filter(id__in=order_ids).aggregate(
        total=Sum("delivery_fee")
    )["total"]
    return total or ZERO


def outstanding_debt(*, created_from=None, created_to=None):
    """
    Outstanding Debt: sum of original amounts for non-cancelled orders
    that have not been settled with the shop (cash_paid_at is empty).
    """
    total = (
        _filter_created_range(
            Order.objects.filter(cash_paid_at__isnull=True).exclude(
                status=OrderStatus.CANCELLED,
            ),
            created_from=created_from,
            created_to=created_to,
        ).aggregate(total=Sum("original_amount"))["total"]
    )
    return total or ZERO


def total_collect_amount(*, created_from=None, created_to=None):
    """
    Total Collect Amount: sum of collect amounts (total_amount) for
    non-cancelled orders.
    """
    total = (
        _filter_created_range(
            Order.objects.exclude(status=OrderStatus.CANCELLED),
            created_from=created_from,
            created_to=created_to,
        ).aggregate(total=Sum("total_amount"))["total"]
    )
    return total or ZERO


def total_royal_charges(*, created_from=None, created_to=None):
    """
    Royal Chgs Total: sum of royal_amount for non-cancelled royal-channel orders.
    """
    total = (
        _filter_created_range(
            Order.objects.filter(
                fulfillment_channel=FulfillmentChannel.ROYAL,
            ).exclude(status=OrderStatus.CANCELLED),
            created_from=created_from,
            created_to=created_to,
        ).aggregate(total=Sum("royal_amount"))["total"]
    )
    return total or ZERO
