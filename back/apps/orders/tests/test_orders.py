from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.orders.models import Order, OrderStatus
from apps.products.models import Product
from apps.shops.models import Shop

User = get_user_model()
PASSWORD = "StrongPass123!"


def make_user(username, role_name):
    ensure_default_roles()
    role = Role.objects.get(name=role_name)
    kwargs = {
        "username": username,
        "email": f"{username}@example.com",
        "password": PASSWORD,
        "role": role,
    }
    if role_name == Role.ADMIN:
        return User.objects.create_superuser(**kwargs)
    return User.objects.create_user(**kwargs)


class OrderAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)
        self.shop = Shop.objects.create(name="Ezee Hub", phone="09999999999")
        self.inactive_shop = Shop.objects.create(
            name="Closed OS",
            phone="09888888888",
            is_active=False,
        )
        self.customer = Customer.objects.create(
            name="Aung Aung",
            phone="09111111111",
            phone2="09444444444",
        )
        self.inactive_customer = Customer.objects.create(
            name="Inactive",
            phone="09222222222",
            is_active=False,
        )
        self.cola = Product.objects.create(
            name="Coca Cola",
            sku="PRD-001",
            price=Decimal("1500.00"),
        )
        self.chips = Product.objects.create(
            name="Potato Chips",
            sku="PRD-003",
            price=Decimal("2500.00"),
        )
        self.inactive_product = Product.objects.create(
            name="Hidden Water",
            sku="PRD-HIDDEN",
            price=Decimal("800.00"),
            is_active=False,
        )

    def _auth(self, username):
        login = self.client.post(
            "/api/v1/auth/login/",
            {"username": username, "password": PASSWORD},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}")

    def _create_courier_job(self, **overrides):
        payload = {
            "shop": self.shop.id,
            "customer": self.customer.id,
            "pickup_date": "2026-11-02",
            "original_amount": "40800.00",
            "delivery_fee": "4500.00",
            "payment_type": "cash_paid",
            "fulfillment_channel": "delivery",
            "note": "Courier job",
        }
        payload.update(overrides)
        return self.client.post("/api/v1/orders/", payload, format="json")

    def _create_legacy_order(self, **overrides):
        payload = {
            "shop": self.shop.id,
            "customer": self.customer.id,
            "items": [
                {"product": self.cola.id, "quantity": "2.00"},
                {"product": self.chips.id, "quantity": "1.00"},
            ],
            "discount_amount": "500.00",
            "delivery_fee": "2000.00",
            "note": "Legacy items order",
        }
        payload.update(overrides)
        return self.client.post("/api/v1/orders/", payload, format="json")

    def test_list_requires_authentication(self):
        response = self.client.get("/api/v1/orders/")
        self.assertEqual(response.status_code, 401)

    def test_create_courier_job_without_items(self):
        self._auth("staff_user")
        response = self._create_courier_job()
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertTrue(data["order_number"].startswith("ED-"))
        self.assertEqual(data["status"], OrderStatus.PENDING)
        self.assertEqual(data["shop"]["name"], "Ezee Hub")
        self.assertEqual(data["customer"]["phone2"], "09444444444")
        self.assertEqual(data["original_amount"], "40800.00")
        self.assertEqual(data["delivery_fee"], "4500.00")
        self.assertEqual(data["total_amount"], "45300.00")
        self.assertEqual(data["payment_type"], "cash_paid")
        self.assertEqual(data["fulfillment_channel"], "delivery")
        self.assertEqual(data["items"], [])
        self.assertEqual(data["payment_status"], "unpaid")

    def test_create_rejects_inactive_shop_and_customer(self):
        self._auth("staff_user")
        inactive_shop = self._create_courier_job(shop=self.inactive_shop.id)
        self.assertEqual(inactive_shop.status_code, 400)
        inactive_customer = self._create_courier_job(customer=self.inactive_customer.id)
        self.assertEqual(inactive_customer.status_code, 400)

    def test_create_legacy_items_still_works(self):
        self._auth("staff_user")
        response = self._create_legacy_order()
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertEqual(data["subtotal"], "5500.00")
        self.assertEqual(data["discount_amount"], "500.00")
        self.assertEqual(data["delivery_fee"], "2000.00")
        self.assertEqual(data["total_amount"], "7000.00")
        self.assertEqual(len(data["items"]), 2)

    def test_create_rejects_inactive_product_on_legacy_items(self):
        self._auth("staff_user")
        response = self._create_legacy_order(
            items=[{"product": self.inactive_product.id, "quantity": "1.00"}],
            discount_amount="0.00",
        )
        self.assertEqual(response.status_code, 400)

    def test_delivery_staff_can_read_but_cannot_create(self):
        self._auth("staff_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        self._auth("delivery_user")
        listed = self.client.get("/api/v1/orders/")
        self.assertEqual(listed.status_code, 200)
        detail = self.client.get(f"/api/v1/orders/{order_id}/")
        self.assertEqual(detail.status_code, 200)
        blocked = self._create_courier_job()
        self.assertEqual(blocked.status_code, 403)

    def test_search_filter_and_pagination(self):
        self._auth("staff_user")
        created = self._create_courier_job()
        order_number = created.data["data"]["order_number"]
        search = self.client.get("/api/v1/orders/", {"search": "Ezee"})
        self.assertEqual(search.status_code, 200)
        numbers = [item["order_number"] for item in search.data["data"]]
        self.assertIn(order_number, numbers)

        channel = self.client.get("/api/v1/orders/", {"fulfillment_channel": "delivery"})
        self.assertTrue(
            all(item["fulfillment_channel"] == "delivery" for item in channel.data["data"])
        )

        unpaid = self.client.get("/api/v1/orders/", {"payment_status": "unpaid"})
        self.assertTrue(all(item["payment_status"] == "unpaid" for item in unpaid.data["data"]))

        paged = self.client.get("/api/v1/orders/", {"page_size": 1})
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_status_workflow_and_cancel_rules(self):
        self._auth("staff_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]

        skipped = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "shipping"},
            format="json",
        )
        self.assertEqual(skipped.status_code, 409)

        confirmed = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "confirmed"},
            format="json",
        )
        self.assertEqual(confirmed.status_code, 200)
        self.assertEqual(confirmed.data["data"]["status"], "confirmed")

        processing = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "processing"},
            format="json",
        )
        self.assertEqual(processing.status_code, 200)

        shipping = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "shipping"},
            format="json",
        )
        self.assertEqual(shipping.status_code, 200)

        cancelled = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancelled.status_code, 409)

        completed = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "completed"},
            format="json",
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.data["data"]["status"], "completed")

    def test_cancel_allowed_before_shipping(self):
        self._auth("staff_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        cancelled = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data["data"]["status"], "cancelled")

    def test_courier_charge_edits_before_shipping(self):
        self._auth("staff_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        updated = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {
                "original_amount": "50000.00",
                "delivery_fee": "5000.00",
                "fulfillment_channel": "royal",
                "payment_type": "deli_chgs_only",
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        data = updated.data["data"]
        self.assertEqual(data["original_amount"], "50000.00")
        self.assertEqual(data["delivery_fee"], "5000.00")
        self.assertEqual(data["total_amount"], "55000.00")
        self.assertEqual(data["fulfillment_channel"], "royal")
        self.assertEqual(data["payment_type"], "deli_chgs_only")

    def test_charge_edits_blocked_once_shipping(self):
        self._auth("staff_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        for status_name in ("confirmed", "processing", "shipping"):
            response = self.client.post(
                f"/api/v1/orders/{order_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
        blocked = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {"delivery_fee": "1000.00"},
            format="json",
        )
        self.assertEqual(blocked.status_code, 409)
        self.assertTrue(Order.objects.filter(pk=order_id, status="shipping").exists())

    def test_missing_order_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/orders/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("message", response.data)
