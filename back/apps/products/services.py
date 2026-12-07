from django.db import transaction

from apps.products.models import Product


@transaction.atomic
def create_product(*, name, sku, price, description="", is_active=True):
    return Product.objects.create(
        name=name,
        sku=sku,
        description=description or "",
        price=price,
        is_active=is_active,
    )


@transaction.atomic
def update_product(product, **fields):
    for field, value in fields.items():
        setattr(product, field, value)
    product.save()
    return product


@transaction.atomic
def delete_product(product):
    product.delete()
