import django_filters

from apps.returns.models import (
    Refund,
    RefundMethod,
    RefundStatus,
    ReturnRequest,
    ReturnStatus,
)


class ReturnRequestFilter(django_filters.FilterSet):
    status = django_filters.ChoiceFilter(choices=ReturnStatus.choices)
    order = django_filters.NumberFilter(field_name="order_id")

    class Meta:
        model = ReturnRequest
        fields = ("status", "order")


class RefundFilter(django_filters.FilterSet):
    return_request = django_filters.NumberFilter(field_name="return_request_id")
    method = django_filters.ChoiceFilter(choices=RefundMethod.choices)
    status = django_filters.ChoiceFilter(choices=RefundStatus.choices)
    reference_number = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Refund
        fields = ("return_request", "method", "status", "reference_number")
