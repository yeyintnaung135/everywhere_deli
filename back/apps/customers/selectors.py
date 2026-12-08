from django.db.models import Q

from apps.customers.models import Customer


def parse_bool(value):
    if value is None or value == "":
        return None
    normalized = str(value).strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True
    if normalized in {"0", "false", "no", "off"}:
        return False
    return None


def list_customers(*, search=None, is_active=None):
    queryset = Customer.objects.all()
    if search:
        queryset = queryset.filter(
            Q(name__icontains=search)
            | Q(phone__icontains=search)
            | Q(phone2__icontains=search)
        )
    active = parse_bool(is_active) if not isinstance(is_active, bool) else is_active
    if active is not None:
        queryset = queryset.filter(is_active=active)
    return queryset


def get_customer(customer_id):
    return Customer.objects.filter(pk=customer_id).first()
