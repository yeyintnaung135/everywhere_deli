import django_filters

from apps.orders.models import FulfillmentChannel, Order, OrderPaymentType, OrderStatus
from apps.orders.selectors import PAYMENT_PAID, PAYMENT_PARTIAL, PAYMENT_UNPAID


class OrderFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=OrderStatus.choices)
    customer = django_filters.NumberFilter(field_name="customer_id")
    shop = django_filters.NumberFilter(field_name="shop_id")
    payment_type = django_filters.ChoiceFilter(choices=OrderPaymentType.choices)
    fulfillment_channel = django_filters.ChoiceFilter(choices=FulfillmentChannel.choices)
    payment_status = django_filters.ChoiceFilter(
        choices=(
            (PAYMENT_UNPAID, "Unpaid"),
            (PAYMENT_PARTIAL, "Partial"),
            (PAYMENT_PAID, "Paid"),
        )
    )
    order_number = django_filters.CharFilter(lookup_expr="icontains")
    created_from = django_filters.DateFilter(
        field_name="created_at",
        lookup_expr="date__gte",
    )
    created_to = django_filters.DateFilter(
        field_name="created_at",
        lookup_expr="date__lte",
    )

    class Meta:
        model = Order
        fields = (
            "status",
            "customer",
            "shop",
            "payment_type",
            "fulfillment_channel",
            "order_number",
        )
