import django_filters

from apps.customers.models import Customer


class CustomerFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()
    phone = django_filters.CharFilter(lookup_expr="icontains")
    name = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Customer
        fields = ("is_active", "phone", "name")
