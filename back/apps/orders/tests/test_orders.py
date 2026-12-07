from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.orders.models import Order, OrderStatus
from apps.products.models import Product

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
        self.customer = Customer.objects.create(name="Aung Aung", phone="09111111111")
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

    def _create_order(self, **overrides):
        payload = {
            "customer": self.customer.id,
            "items": [
                {"product": self.cola.id, "quantity": "2.00"},
                {"product": self.chips.id, "quantity": "1.00"},
            ],
            "discount_amount": "500.00",
            "delivery_fee": "2000.00",
            "note": "API order",
        }
        payload.update(overrides)
        return self.client.post("/api/v1/orders/", payload, format="json")

    def test_list_requires_authentication(self):
        response = self.client.get("/api/v1/orders/")
        self.assertEqual(response.status_code, 401)

    def test_create_calculates_decimal_totals(self):
        self._auth("staff_user")
        response = self._create_order()
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertTrue(data["order_number"].startswith("ED-"))
        self.assertEqual(data["status"], OrderStatus.PENDING)
        self.assertEqual(data["subtotal"], "5500.00")
        self.assertEqual(data["discount_amount"], "500.00")
        self.assertEqual(data["delivery_fee"], "2000.00")
        self.assertEqual(data["total_amount"], "7000.00")
        self.assertEqual(data["total_paid"], "0.00")
        self.assertEqual(data["remaining_balance"], "7000.00")
        self.assertEqual(data["payment_status"], "unpaid")
        self.assertEqual(len(data["items"]), 2)
        self.assertEqual(data["items"][0]["unit_price"], "1500.00")
        self.assertEqual(data["items"][0]["subtotal"], "3000.00")

    def test_create_rejects_inactive_customer_and_product(self):
        self._auth("staff_user")
        inactive_customer = self._create_order(customer=self.inactive_customer.id)
        self.assertEqual(inactive_customer.status_code, 400)
        inactive_product = self._create_order(
            items=[{"product": self.inactive_product.id, "quantity": "1.00"}]
        )
        self.assertEqual(inactive_product.status_code, 400)

    def test_discount_cannot_exceed_subtotal(self):
        self._auth("staff_user")
        response = self._create_order(discount_amount="6000.00")
        self.assertEqual(response.status_code, 400)
        self.assertIn("discount_amount", response.data["errors"])

    def test_delivery_staff_can_read_but_cannot_create(self):
        self._auth("staff_user")
        created = self._create_order()
        order_id = created.data["data"]["id"]
        self._auth("delivery_user")
        listed = self.client.get("/api/v1/orders/")
        self.assertEqual(listed.status_code, 200)
        detail = self.client.get(f"/api/v1/orders/{order_id}/")
        self.assertEqual(detail.status_code, 200)
        blocked = self._create_order()
        self.assertEqual(blocked.status_code, 403)

    def test_search_filter_and_pagination(self):
        self._auth("staff_user")
        created = self._create_order()
        order_number = created.data["data"]["order_number"]
        search = self.client.get("/api/v1/orders/", {"search": "Aung"})
        self.assertEqual(search.status_code, 200)
        numbers = [item["order_number"] for item in search.data["data"]]
        self.assertIn(order_number, numbers)

        unpaid = self.client.get("/api/v1/orders/", {"payment_status": "unpaid"})
        self.assertTrue(all(item["payment_status"] == "unpaid" for item in unpaid.data["data"]))

        paged = self.client.get("/api/v1/orders/", {"page_size": 1})
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_status_workflow_and_cancel_rules(self):
        self._auth("staff_user")
        created = self._create_order()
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
        created = self._create_order()
        order_id = created.data["data"]["id"]
        cancelled = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data["data"]["status"], "cancelled")

    def test_item_edits_recalculate_totals_before_shipping(self):
        self._auth("staff_user")
        created = self._create_order()
        order_id = created.data["data"]["id"]
        updated = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {
                "items": [{"product": self.cola.id, "quantity": "3.00"}],
                "discount_amount": "0.00",
                "delivery_fee": "1000.00",
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        data = updated.data["data"]
        self.assertEqual(data["subtotal"], "4500.00")
        self.assertEqual(data["total_amount"], "5500.00")
        self.assertEqual(len(data["items"]), 1)

    def test_item_edits_blocked_once_shipping(self):
        self._auth("staff_user")
        created = self._create_order()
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
            {"items": [{"product": self.cola.id, "quantity": "1.00"}]},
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
