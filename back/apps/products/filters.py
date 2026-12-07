import django_filters

from apps.products.models import Product


class ProductFilter(django_filters.FilterSet):
    is_active = django_filters.BooleanFilter()
    sku = django_filters.CharFilter(lookup_expr="icontains")
    name = django_filters.CharFilter(lookup_expr="icontains")

    class Meta:
        model = Product
        fields = ("is_active", "sku", "name")
