from decimal import Decimal, ROUND_HALF_UP

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.exceptions import ConflictError
from apps.common.validators import clean_phone, clean_plain_text
from apps.customers.models import Customer
from apps.customers.services import create_customer, default_location
from apps.orders.models import (
    FulfillmentChannel,
    Order,
    OrderItem,
    OrderPaymentType,
    OrderStatus,
)
from apps.orders.selectors import get_order
from apps.payments.models import PaymentStatus
from apps.products.models import Product
from apps.shops.models import Shop

TWOPLACES = Decimal("0.01")
ZERO = Decimal("0.00")

SETTLEMENT_FIELDS = {
    "other_receivable",
    "other_payable",
    "cash_receive",
    "cash_received_from_royal",
    "royal_amount",
    "royal_receive_date",
    "royal_payment_status",
    "royal_receive_amount",
    "cash_paid_at",
    "cash_paid_amount",
}


def money(value):
    return Decimal(value).quantize(TWOPLACES, rounding=ROUND_HALF_UP)


def completed_paid_amount(order):
    total = ZERO
    for payment in order.payments.all():
        if payment.status == PaymentStatus.COMPLETED:
            total += money(payment.amount)
    return money(total)


def remaining_balance(order):
    return money(order.total_amount) - completed_paid_amount(order)


def generate_order_number():
    stamp = timezone.now().strftime("%Y%m%d")
    prefix = f"ED-{stamp}-"
    last = (
        Order.objects.filter(order_number__startswith=prefix)
        .order_by("-order_number")
        .values_list("order_number", flat=True)
        .first()
    )
    sequence = 1
    if last:
        try:
            sequence = int(str(last).rsplit("-", 1)[-1]) + 1
        except ValueError:
            sequence = Order.objects.filter(order_number__startswith=prefix).count() + 1
    return f"{prefix}{sequence:04d}"


def _customer_instance(customer):
    if isinstance(customer, Customer):
        return customer
    instance = Customer.objects.filter(pk=customer).first()
    if instance is None:
        raise ValidationError({"customer": ["Customer not found."]})
    return instance


def resolve_order_customer(
    *,
    customer=None,
    receiver_name="",
    receiver_phone="",
    receiver_phone2="",
    receiver_address="",
    receiver_city="",
    receiver_township="",
):
    """Accept an existing customer id/instance, or typed receiver fields."""
    if customer is not None:
        return _customer_instance(customer)

    name = clean_plain_text(receiver_name, max_length=150, required=True)
    phone = clean_phone(receiver_phone, max_length=30, required=True)
    phone2 = clean_phone(receiver_phone2, max_length=30, required=False)
    address = clean_plain_text(
        receiver_address, max_length=2000, required=False, allow_newlines=True
    )
    city = clean_plain_text(receiver_city, max_length=100, required=False)
    township = clean_plain_text(receiver_township, max_length=100, required=False)

    existing = Customer.objects.filter(phone=phone).first()
    if existing is not None:
        if not existing.is_active:
            raise ValidationError(
                {"receiver_phone": ["Inactive receivers cannot be used for orders."]}
            )
        update_fields = []
        if name and existing.name != name:
            existing.name = name
            update_fields.append("name")
        if phone2 and existing.phone2 != phone2:
            existing.phone2 = phone2
            update_fields.append("phone2")
        if address and existing.address != address:
            existing.address = address
            update_fields.append("address")
        if city and existing.city != city:
            existing.city = city
            update_fields.append("city")
        if township and existing.township != township:
            existing.township = township
            update_fields.append("township")
        if update_fields:
            update_fields.append("updated_at")
            existing.save(update_fields=update_fields)
        return existing

    return create_customer(
        name=name,
        phone=phone,
        phone2=phone2,
        address=address,
        city=default_location(city),
        township=default_location(township),
    )


def _shop_instance(shop):
    if isinstance(shop, Shop):
        return shop
    instance = Shop.objects.filter(pk=shop).first()
    if instance is None:
        raise ValidationError({"shop": ["Shop not found."]})
    return instance


def _product_instance(product):
    if isinstance(product, Product):
        return product
    instance = Product.objects.filter(pk=product).first()
    if instance is None:
        raise ValidationError({"items": ["Product not found."]})
    return instance


def _prepare_items(items):
    if not items:
        raise ValidationError({"items": ["At least one order item is required."]})
    prepared = []
    seen_products = set()
    for index, item in enumerate(items, start=1):
        product = _product_instance(item["product"])
        quantity = money(item["quantity"])
        if quantity <= ZERO:
            raise ValidationError(
                {"items": [f"Item {index} quantity must be greater than zero."]}
            )
        if not product.is_active:
            raise ValidationError(
                {"items": [f"Product {product.sku} is inactive."]}
            )
        if product.pk in seen_products:
            raise ValidationError(
                {"items": [f"Product {product.sku} is listed more than once."]}
            )
        seen_products.add(product.pk)
        unit_price = money(product.price)
        prepared.append(
            {
                "product": product,
                "product_name": product.name,
                "quantity": quantity,
                "unit_price": unit_price,
                "subtotal": money(unit_price * quantity),
            }
        )
    return prepared


def _totals_from_items(prepared_items, discount_amount, delivery_fee):
    discount_amount = money(discount_amount or ZERO)
    delivery_fee = money(delivery_fee or ZERO)
    if discount_amount < ZERO:
        raise ValidationError({"discount_amount": ["Discount cannot be negative."]})
    if delivery_fee < ZERO:
        raise ValidationError({"delivery_fee": ["Delivery fee cannot be negative."]})
    subtotal = money(sum((item["subtotal"] for item in prepared_items), ZERO))
    if discount_amount > subtotal:
        raise ValidationError(
            {"discount_amount": ["Discount cannot exceed the order subtotal."]}
        )
    total_amount = money(subtotal - discount_amount + delivery_fee)
    if total_amount < ZERO:
        raise ValidationError({"total_amount": ["Order total cannot be negative."]})
    return subtotal, discount_amount, delivery_fee, total_amount, subtotal


def _totals_from_cod(original_amount, delivery_fee, total_amount=None, discount_amount=ZERO):
    original_amount = money(original_amount or ZERO)
    delivery_fee = money(delivery_fee or ZERO)
    discount_amount = money(discount_amount or ZERO)
    if delivery_fee < ZERO:
        raise ValidationError({"delivery_fee": ["Delivery fee cannot be negative."]})
    if discount_amount < ZERO:
        raise ValidationError({"discount_amount": ["Discount cannot be negative."]})
    if total_amount is None:
        total_amount = money(original_amount - discount_amount + delivery_fee)
    else:
        total_amount = money(total_amount)
    return original_amount, discount_amount, delivery_fee, total_amount


def _replace_items(order, prepared_items):
    order.items.all().delete()
    if not prepared_items:
        return
    OrderItem.objects.bulk_create(
        [
            OrderItem(
                order=order,
                product=item["product"],
                product_name=item["product_name"],
                quantity=item["quantity"],
                unit_price=item["unit_price"],
                subtotal=item["subtotal"],
            )
            for item in prepared_items
        ]
    )


def _ensure_linked_shop_active(order):
    shop = getattr(order, "shop", None)
    if shop is not None and not shop.is_active:
        raise ValidationError(
            {"shop": ["Orders linked to inactive shops cannot be updated."]}
        )


def apply_status_transition(order, new_status):
    if new_status == order.status:
        return order
    valid_statuses = {choice.value for choice in OrderStatus}
    if new_status not in valid_statuses:
        raise ValidationError({"status": [f"Invalid status: {new_status}."]})
    if (
        order.status == OrderStatus.COMPLETED
        and new_status == OrderStatus.CANCELLED
    ):
        raise ConflictError("Completed orders cannot be cancelled.")
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    return order


def _apply_settlement(order, fields):
    for field in SETTLEMENT_FIELDS:
        if field in fields:
            value = fields[field]
            if field.endswith("_amount") or field in {
                "other_receivable",
                "other_payable",
                "cash_receive",
                "cash_received_from_royal",
            }:
                setattr(order, field, money(value or ZERO))
            elif field == "royal_payment_status":
                setattr(order, field, value or "")
            else:
                setattr(order, field, value)


@transaction.atomic
def create_order(
    *,
    customer,
    shop,
    items=None,
    pickup_date=None,
    delivery_date=None,
    original_amount=ZERO,
    discount_amount=ZERO,
    delivery_fee=ZERO,
    total_amount=None,
    payment_type=OrderPaymentType.CASH_PAID,
    fulfillment_channel=FulfillmentChannel.DELIVERY,
    note="",
    **settlement,
):
    customer = _customer_instance(customer)
    if not customer.is_active:
        raise ValidationError({"customer": ["Inactive customers cannot be used for orders."]})

    shop = _shop_instance(shop)
    if not shop.is_active:
        raise ValidationError({"shop": ["Inactive shops cannot be used for orders."]})

    prepared = []
    if items:
        prepared = _prepare_items(items)
        subtotal, discount_amount, delivery_fee, total_amount, original_amount = (
            _totals_from_items(prepared, discount_amount, delivery_fee)
        )
    else:
        original_amount, discount_amount, delivery_fee, total_amount = _totals_from_cod(
            original_amount,
            delivery_fee,
            total_amount=total_amount,
            discount_amount=discount_amount,
        )
        subtotal = original_amount

    order = None
    last_error = None
    for _ in range(5):
        try:
            order = Order.objects.create(
                order_number=generate_order_number(),
                shop=shop,
                customer=customer,
                pickup_date=pickup_date,
                delivery_date=delivery_date,
                status=OrderStatus.PENDING,
                payment_type=payment_type or OrderPaymentType.CASH_PAID,
                fulfillment_channel=fulfillment_channel or FulfillmentChannel.DELIVERY,
                original_amount=original_amount,
                subtotal=subtotal,
                discount_amount=discount_amount,
                delivery_fee=delivery_fee,
                total_amount=total_amount,
                note=note or "",
            )
            break
        except IntegrityError as exc:
            last_error = exc
    if order is None:
        raise ConflictError("Could not allocate a unique order number.") from last_error

    _apply_settlement(order, settlement)
    if any(field in settlement for field in SETTLEMENT_FIELDS):
        order.save()

    if prepared:
        _replace_items(order, prepared)
    return get_order(order.id)


@transaction.atomic
def update_order(order, **fields):
    order = (
        Order.objects.select_for_update()
        .select_related("customer", "shop")
        .get(pk=order.pk)
    )
    _ensure_linked_shop_active(order)
    next_status = fields.pop("status", None)
    items = fields.pop("items", None)
    customer = fields.pop("customer", None)
    shop = fields.pop("shop", None)

    if customer is not None:
        customer = _customer_instance(customer)
        # Keep existing inactive receiver on the job; block switching to a new one.
        if not customer.is_active and order.customer_id != customer.id:
            raise ValidationError(
                {"customer": ["Inactive customers cannot be used for orders."]}
            )
        order.customer = customer

    if shop is not None:
        shop = _shop_instance(shop)
        if not shop.is_active:
            raise ValidationError({"shop": ["Inactive shops cannot be used for orders."]})
        order.shop = shop

    if "note" in fields:
        order.note = fields["note"] or ""

    if "pickup_date" in fields:
        order.pickup_date = fields["pickup_date"]

    if "delivery_date" in fields:
        order.delivery_date = fields["delivery_date"]

    if "payment_type" in fields and fields["payment_type"] is not None:
        order.payment_type = fields["payment_type"]

    if "fulfillment_channel" in fields and fields["fulfillment_channel"] is not None:
        order.fulfillment_channel = fields["fulfillment_channel"]

    money_edit = items is not None or any(
        key in fields
        for key in ("discount_amount", "delivery_fee", "original_amount", "total_amount")
    )
    if money_edit:
        if items is not None:
            prepared = _prepare_items(items)
            discount_amount = fields.get("discount_amount", order.discount_amount)
            delivery_fee = fields.get("delivery_fee", order.delivery_fee)
            subtotal, discount_amount, delivery_fee, total_amount, original_amount = (
                _totals_from_items(prepared, discount_amount, delivery_fee)
            )
            _replace_items(order, prepared)
        else:
            original_amount, discount_amount, delivery_fee, total_amount = _totals_from_cod(
                fields.get("original_amount", order.original_amount),
                fields.get("delivery_fee", order.delivery_fee),
                total_amount=(
                    fields["total_amount"] if "total_amount" in fields else None
                ),
                discount_amount=fields.get("discount_amount", order.discount_amount),
            )
            subtotal = original_amount
            if order.items.exists() and any(
                key in fields for key in ("original_amount", "total_amount")
            ):
                # Courier money edit without items leaves existing line items untouched
                # unless items were explicitly replaced above.
                pass

        paid = completed_paid_amount(order)
        if total_amount < paid:
            raise ConflictError(
                "Order total cannot be lower than completed payments already recorded."
            )
        order.original_amount = original_amount
        order.subtotal = subtotal
        order.discount_amount = discount_amount
        order.delivery_fee = delivery_fee
        order.total_amount = total_amount

    _apply_settlement(order, fields)
    order.save()
    if next_status is not None:
        apply_status_transition(order, next_status)
    return get_order(order.id)


@transaction.atomic
def cancel_order(order):
    order = Order.objects.select_for_update().get(pk=order.pk)
    return update_order(order, status=OrderStatus.CANCELLED)


@transaction.atomic
def change_order_status(order, status):
    order = (
        Order.objects.select_for_update()
        .select_related("shop")
        .get(pk=order.pk)
    )
    _ensure_linked_shop_active(order)
    apply_status_transition(order, status)
    return get_order(order.id)


@transaction.atomic
def set_order_parcel_photo(order, photo):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.parcel_photo:
        order.parcel_photo.delete(save=False)
    order.parcel_photo = photo
    order.save(update_fields=["parcel_photo", "updated_at"])
    return get_order(order.id)


@transaction.atomic
def clear_order_parcel_photo(order):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.parcel_photo:
        order.parcel_photo.delete(save=False)
    order.parcel_photo = None
    order.save(update_fields=["parcel_photo", "updated_at"])
    return get_order(order.id)
