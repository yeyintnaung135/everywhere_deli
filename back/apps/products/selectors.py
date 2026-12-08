from django.db.models import Q

from apps.customers.selectors import parse_bool
from apps.products.models import Product


def list_products(*, search=None, is_active=None):
    queryset = Product.objects.all().order_by("-created_at")
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search) | Q(sku__icontains=search) | Q(description__icontains=search)
        )
    active = parse_bool(is_active) if not isinstance(is_active, bool) else is_active
    if active is not None:
        queryset = queryset.filter(is_active=active)
    return queryset


def get_product(product_id):
    return Product.objects.filter(pk=product_id).first()
