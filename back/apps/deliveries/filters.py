import django_filters

from apps.deliveries.models import (
    Delivery,
    DeliveryPayment,
    DeliveryPaymentMethod,
    DeliveryPaymentStatus,
    DeliveryProvider,
    DeliveryStatus,
)
from apps.deliveries.selectors import PAYMENT_PAID, PAYMENT_PARTIAL, PAYMENT_UNPAID


class DeliveryFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=DeliveryStatus.choices)
    provider = django_filters.ChoiceFilter(choices=DeliveryProvider.choices)
    order = django_filters.NumberFilter(field_name="order_id")
    payment_status = django_filters.ChoiceFilter(
        choices=(
            (PAYMENT_UNPAID, "Unpaid"),
            (PAYMENT_PARTIAL, "Partial"),
            (PAYMENT_PAID, "Paid"),
        )
    )
    tracking_number = django_filters.CharFilter(lookup_expr="icontains")
    created_from = django_filters.DateFilter(
        field_name="created_at",
        lookup_expr="date__gte",
    )
    created_to = django_filters.DateFilter(
        field_name="created_at",
        lookup_expr="date__lte",
    )

    class Meta:
        model = Delivery
        fields = ("status", "provider", "order", "tracking_number")


class DeliveryPaymentFilter(django_filters.FilterSet):
    delivery = django_filters.NumberFilter(field_name="delivery_id")
    method = django_filters.ChoiceFilter(choices=DeliveryPaymentMethod.choices)
    status = django_filters.ChoiceFilter(choices=DeliveryPaymentStatus.choices)
    reference_number = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = DeliveryPayment
        fields = ("delivery", "method", "status", "reference_number")
