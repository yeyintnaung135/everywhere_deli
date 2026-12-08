import django_filters

from apps.shops.models import Shop


class ShopFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()
    phone = django_filters.CharFilter(lookup_expr="icontains")
    name = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Shop
        fields = ("is_active", "phone", "name")
