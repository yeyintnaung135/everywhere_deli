from django.db import transaction

from apps.shops.models import Shop


@transaction.atomic
def create_shop(*, name, phone="", address="", note="", is_active=True):
    return Shop.objects.create(
        name=name,
        phone=phone or "",
        address=address or "",
        note=note or "",
        is_active=is_active,
    )


@transaction.atomic
def update_shop(shop, **fields):
    for field, value in fields.items():
        setattr(shop, field, value)
    shop.save()
    return shop


@transaction.atomic
def delete_shop(shop):
    shop.delete()
