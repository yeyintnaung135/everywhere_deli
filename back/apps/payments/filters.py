import django_filters

from apps.payments.models import Payment, PaymentMethod, PaymentStatus


class PaymentFilter(django_filters.FilterSet):
    order = django_filters.NumberFilter(field_name="order_id")
    method = django_filters.ChoiceFilter(choices=PaymentMethod.choices)
    status = django_filters.ChoiceFilter(choices=PaymentStatus.choices)
    reference_number = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Payment
        fields = ("order", "method", "status", "reference_number")
