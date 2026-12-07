from decimal import Decimal, ROUND_HALF_UP

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.common.exceptions import ConflictError
from apps.customers.models import Customer
from apps.orders.models import Order, OrderItem, OrderStatus
from apps.orders.selectors import get_order
from apps.payments.models import PaymentStatus
from apps.products.models import Product

TWOPLACES = Decimal("0.01")
ZERO = Decimal("0.00")

ALLOWED_TRANSITIONS = {
    OrderStatus.PENDING: {OrderStatus.CONFIRMED, OrderStatus.CANCELLED},
    OrderStatus.CONFIRMED: {OrderStatus.PROCESSING, OrderStatus.CANCELLED},
    OrderStatus.PROCESSING: {OrderStatus.SHIPPING, OrderStatus.CANCELLED},
    OrderStatus.SHIPPING: {OrderStatus.COMPLETED},
    OrderStatus.COMPLETED: set(),
    OrderStatus.CANCELLED: set(),
}

EDITABLE_STATUSES = {
    OrderStatus.PENDING,
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
}

CANCELABLE_STATUSES = {
    OrderStatus.PENDING,
    OrderStatus.CONFIRMED,
    OrderStatus.PROCESSING,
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


def _totals(prepared_items, discount_amount, delivery_fee):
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
    return subtotal, discount_amount, delivery_fee, total_amount


def _replace_items(order, prepared_items):
    order.items.all().delete()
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


def _assert_editable(order):
    if order.status not in EDITABLE_STATUSES:
        raise ConflictError(
            "Order items and charges can only be changed before shipping."
        )


def apply_status_transition(order, new_status):
    if new_status == order.status:
        return order
    allowed = ALLOWED_TRANSITIONS.get(order.status, set())
    if new_status not in allowed:
        raise ConflictError(
            f"Cannot change order status from {order.status} to {new_status}."
        )
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    return order


@transaction.atomic
def create_order(*, customer, items, discount_amount=ZERO, delivery_fee=ZERO, note=""):
    customer = _customer_instance(customer)
    if not customer.is_active:
        raise ValidationError({"customer": ["Inactive customers cannot be used for orders."]})
    prepared = _prepare_items(items)
    subtotal, discount_amount, delivery_fee, total_amount = _totals(
        prepared, discount_amount, delivery_fee
    )
    order = None
    last_error = None
    for _ in range(5):
        try:
            order = Order.objects.create(
                order_number=generate_order_number(),
                customer=customer,
                status=OrderStatus.PENDING,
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
    _replace_items(order, prepared)
    return get_order(order.id)


@transaction.atomic
def update_order(order, **fields):
    order = Order.objects.select_for_update().select_related("customer").get(pk=order.pk)
    next_status = fields.pop("status", None)
    items = fields.pop("items", None)
    customer = fields.pop("customer", None)
    wants_charge_edit = bool(
        items is not None
        or customer is not None
        or "discount_amount" in fields
        or "delivery_fee" in fields
    )
    if wants_charge_edit:
        _assert_editable(order)

    if customer is not None:
        customer = _customer_instance(customer)
        if not customer.is_active:
            raise ValidationError(
                {"customer": ["Inactive customers cannot be used for orders."]}
            )
        order.customer = customer

    if "note" in fields:
        order.note = fields["note"] or ""

    if items is not None or "discount_amount" in fields or "delivery_fee" in fields:
        if items is not None:
            prepared = _prepare_items(items)
        else:
            prepared = [
                {
                    "product": item.product,
                    "product_name": item.product_name,
                    "quantity": money(item.quantity),
                    "unit_price": money(item.unit_price),
                    "subtotal": money(item.subtotal),
                }
                for item in order.items.select_related("product")
            ]
            if not prepared:
                raise ValidationError({"items": ["At least one order item is required."]})
        discount_amount = fields.get("discount_amount", order.discount_amount)
        delivery_fee = fields.get("delivery_fee", order.delivery_fee)
        subtotal, discount_amount, delivery_fee, total_amount = _totals(
            prepared, discount_amount, delivery_fee
        )
        paid = completed_paid_amount(order)
        if total_amount < paid:
            raise ConflictError(
                "Order total cannot be lower than completed payments already recorded."
            )
        order.subtotal = subtotal
        order.discount_amount = discount_amount
        order.delivery_fee = delivery_fee
        order.total_amount = total_amount
        if items is not None:
            _replace_items(order, prepared)

    order.save()
    if next_status is not None:
        apply_status_transition(order, next_status)
    return get_order(order.id)


@transaction.atomic
def cancel_order(order):
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.status not in CANCELABLE_STATUSES:
        raise ConflictError(
            "Orders can only be cancelled from pending, confirmed, or processing."
        )
    return update_order(order, status=OrderStatus.CANCELLED)


@transaction.atomic
def change_order_status(order, status):
    order = Order.objects.select_for_update().get(pk=order.pk)
    apply_status_transition(order, status)
    return get_order(order.id)
