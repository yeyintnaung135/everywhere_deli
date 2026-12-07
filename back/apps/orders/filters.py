import django_filters

from apps.orders.models import Order, OrderStatus
from apps.orders.selectors import PAYMENT_PAID, PAYMENT_PARTIAL, PAYMENT_UNPAID


class OrderFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=OrderStatus.choices)
    customer = django_filters.NumberFilter(field_name="customer_id")
    payment_status = django_filters.ChoiceFilter(
        choices=(
            (PAYMENT_UNPAID, "Unpaid"),
            (PAYMENT_PARTIAL, "Partial"),
            (PAYMENT_PAID, "Paid"),
        )
    )
    order_number = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Order
        fields = ("status", "customer", "order_number")
