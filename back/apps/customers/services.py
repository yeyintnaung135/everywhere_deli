from django.db import transaction

from apps.customers.models import Customer

DEFAULT_LOCATION = "Yangon"


def default_location(value):
    text = (value or "").strip()
    return text or DEFAULT_LOCATION


@transaction.atomic
def create_customer(
    *,
    name,
    phone,
    phone2="",
    address="",
    city="Yangon",
    township="Yangon",
    note="",
    is_active=True,
):
    return Customer.objects.create(
        name=name,
        phone=phone,
        phone2=phone2 or "",
        address=address or "",
        city=default_location(city),
        township=default_location(township),
        note=note or "",
        is_active=is_active,
    )


@transaction.atomic
def update_customer(customer, **fields):
    for field, value in fields.items():
        setattr(customer, field, value)
    customer.save()
    return customer


@transaction.atomic
def delete_customer(customer):
    customer.delete()
