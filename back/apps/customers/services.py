from django.db import transaction

from apps.customers.models import Customer


@transaction.atomic
def create_customer(*, name, phone, phone2="", address="", note="", is_active=True):
    return Customer.objects.create(
        name=name,
        phone=phone,
        phone2=phone2 or "",
        address=address or "",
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
