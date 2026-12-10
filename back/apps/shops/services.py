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
    """Soft-delete: deactivate the shop instead of removing the row."""
    if not shop.is_active:
        return shop
    shop.is_active = False
    shop.save(update_fields=["is_active", "updated_at"])
    return shop
