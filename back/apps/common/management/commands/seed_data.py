
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.common.models import Role
from apps.common.services import assign_role, ensure_default_roles
from apps.customers.models import Customer
from apps.products.models import Product
from apps.orders.models import Order, OrderItem
from apps.payments.models import Payment
from apps.deliveries.models import Delivery, DeliveryPayment

User = get_user_model()

DEMO_PASSWORD = "DeliDemo123!"


class Command(BaseCommand):
    help = "Create EverywhereDeli demo data"

    def _seed_users(self):
        ensure_default_roles()
        users_data = [
            {
                "username": "superadmin",
                "email": "superadmin@everywheredeli.local",
                "first_name": "Store",
                "last_name": "Admin",
                "role": Role.ADMIN,
            },
            {
                "username": "admin",
                "email": "admin@everywheredeli.local",
                "first_name": "Store",
                "last_name": "Manager",
                "role": Role.MANAGER,
            },
            {
                "username": "manager",
                "email": "manager@everywheredeli.local",
                "first_name": "Ops",
                "last_name": "Manager",
                "role": Role.MANAGER,
            },
            {
                "username": "staff",
                "email": "staff@everywheredeli.local",
                "first_name": "Counter",
                "last_name": "Staff",
                "role": Role.STAFF,
            },
            {
                "username": "staff2",
                "email": "staff2@everywheredeli.local",
                "first_name": "Floor",
                "last_name": "Staff",
                "role": Role.STAFF,
            },
            {
                "username": "delivery",
                "email": "delivery@everywheredeli.local",
                "first_name": "Route",
                "last_name": "Delivery",
                "role": Role.DELIVERY_STAFF,
            },
        ]

        for data in users_data:
            role = Role.objects.get(name=data["role"])
            user, _ = User.objects.update_or_create(
                username=data["username"],
                defaults={
                    "email": data["email"],
                    "first_name": data["first_name"],
                    "last_name": data["last_name"],
                    "is_active": True,
                    "role": role,
                },
            )
            user.set_password(DEMO_PASSWORD)
            user.save(update_fields=["password"])
            assign_role(user, data["role"])

        return users_data

    @transaction.atomic
    def handle(self, *args, **options):
        users_data = self._seed_users()
        customers_data = [
            {
                "name": "Aung Aung",
                "phone": "09123456789",
                "address": "Sanchaung, Yangon",
            },
            {
                "name": "Su Su",
                "phone": "09987654321",
                "address": "Kamayut, Yangon",
            },
            {
                "name": "Kyaw Kyaw",
                "phone": "09456789123",
                "address": "Hlaing, Yangon",
            },
            {
                "name": "Mya Mya",
                "phone": "09777777777",
                "address": "Bahan, Yangon",
            },
            {
                "name": "Mg Mg",
                "phone": "09222222222",
                "address": "Mayangone, Yangon",
            },
        ]

        customers = {}

        for data in customers_data:
            customer, _ = Customer.objects.update_or_create(
                phone=data["phone"],
                defaults=data,
            )
            customers[data["phone"]] = customer

        products_data = [
            ("PRD-001", "Coca Cola", "1500"),
            ("PRD-002", "Pepsi", "1500"),
            ("PRD-003", "Potato Chips", "2500"),
            ("PRD-004", "Instant Noodles", "1200"),
            ("PRD-005", "Mineral Water", "800"),
            ("PRD-006", "Coffee Mix", "1800"),
            ("PRD-007", "Chocolate", "3000"),
            ("PRD-008", "Milk", "2500"),
        ]

        products = {}

        for sku, name, price in products_data:
            product, _ = Product.objects.update_or_create(
                sku=sku,
                defaults={
                    "name": name,
                    "price": Decimal(price),
                    "is_active": True,
                },
            )
            products[sku] = product

        orders_data = [
            {
                "number": "ED-2026-0001",
                "customer": "09123456789",
                "status": "completed",
                "items": [("PRD-001", 2), ("PRD-003", 1)],
                "delivery_fee": "2000",
                "payment": ("cash", "completed", "5000"),
                "provider": "royal",
                "provider_charge": "2500",
                "delivery_payment": ("aya_pay", "completed", "2500"),
                "delivery_status": "delivered",
            },
            {
                "number": "ED-2026-0002",
                "customer": "09987654321",
                "status": "confirmed",
                "items": [("PRD-004", 3), ("PRD-005", 2)],
                "delivery_fee": "2500",
                "payment": ("kpay", "completed", "6000"),
                "provider": "biker",
                "provider_charge": "3000",
                "delivery_payment": ("cash", "completed", "3000"),
                "delivery_status": "in_transit",
            },
            {
                "number": "ED-2026-0003",
                "customer": "09456789123",
                "status": "pending",
                "items": [("PRD-006", 2), ("PRD-007", 1)],
                "delivery_fee": "2000",
                "payment": None,
                "provider": "royal",
                "provider_charge": "2500",
                "delivery_payment": None,
                "delivery_status": "pending",
            },
            {
                "number": "ED-2026-0004",
                "customer": "09777777777",
                "status": "processing",
                "items": [("PRD-002", 4), ("PRD-008", 2)],
                "delivery_fee": "3000",
                "payment": ("kpay", "completed", "5000"),
                "provider": "biker",
                "provider_charge": "3500",
                "delivery_payment": ("kpay", "completed", "3500"),
                "delivery_status": "assigned",
            },
            {
                "number": "ED-2026-0005",
                "customer": "09222222222",
                "status": "cancelled",
                "items": [("PRD-001", 1), ("PRD-005", 2)],
                "delivery_fee": "2000",
                "payment": None,
                "provider": "royal",
                "provider_charge": "2500",
                "delivery_payment": None,
                "delivery_status": "cancelled",
            },
        ]

        for data in orders_data:
            order, created = Order.objects.update_or_create(
                order_number=data["number"],
                defaults={
                    "customer": customers[data["customer"]],
                    "status": data["status"],
                    "delivery_fee": Decimal(data["delivery_fee"]),
                    "discount_amount": Decimal("0"),
                    "note": "Demo order",
                },
            )

            if created or not order.items.exists():
                order.items.all().delete()

                subtotal = Decimal("0")

                for sku, quantity in data["items"]:
                    product = products[sku]
                    unit_price = product.price
                    item_subtotal = unit_price * quantity

                    OrderItem.objects.create(
                        order=order,
                        product=product,
                        product_name=product.name,
                        quantity=quantity,
                        unit_price=unit_price,
                        subtotal=item_subtotal,
                    )

                    subtotal += item_subtotal

                order.subtotal = subtotal
                order.total_amount = (
                    subtotal
                    + order.delivery_fee
                    - order.discount_amount
                )
                order.save()

            payment_data = data["payment"]

            if payment_data:
                method, status, amount = payment_data

                Payment.objects.get_or_create(
                    order=order,
                    reference_number=f"DEMO-{data['number']}",
                    defaults={
                        "amount": Decimal(amount),
                        "method": method,
                        "status": status,
                        "paid_at": timezone.now(),
                        "note": "Demo payment",
                    },
                )

            delivery, _ = Delivery.objects.update_or_create(
                order=order,
                defaults={
                    "provider": data["provider"],
                    "provider_charge": Decimal(data["provider_charge"]),
                    "status": data["delivery_status"],
                    "note": "Demo delivery",
                },
            )

            delivery_payment_data = data["delivery_payment"]

            if delivery_payment_data:
                method, status, amount = delivery_payment_data

                DeliveryPayment.objects.get_or_create(
                    delivery=delivery,
                    note="Demo provider payment",
                    defaults={
                        "amount": Decimal(amount),
                        "method": method,
                        "status": status,
                        "reference_number": f"DEL-{data['number']}",
                        "paid_at": timezone.now(),
                    },
                )

        self.stdout.write(self.style.SUCCESS("EverywhereDeli demo data created successfully!"))
        self.stdout.write("Demo login accounts:")
        for data in users_data:
            self.stdout.write(
                f"  {data['role']}: {data['username']} / {DEMO_PASSWORD}"
            )
