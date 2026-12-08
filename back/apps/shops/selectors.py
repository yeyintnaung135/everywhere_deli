from django.db.models import Q

from apps.customers.selectors import parse_bool
from apps.shops.models import Shop


def list_shops(*, search=None, is_active=None):
    queryset = Shop.objects.all()
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search)
            | Q(phone__icontains=search)
            | Q(address__icontains=search)
        )
    active = parse_bool(is_active) if not isinstance(is_active, bool) else is_active
    if active is not None:
        queryset = queryset.filter(is_active=active)
    return queryset


def get_shop(shop_id):
    return Shop.objects.filter(pk=shop_id).first()
