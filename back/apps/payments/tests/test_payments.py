from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.payments.models import Payment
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


class PaymentAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)
        self.customer = Customer.objects.create(name="Aung Aung", phone="09111111111")
        self.shop = Shop.objects.create(name="Ezee Hub")
        self.product = Product.objects.create(
            name="Coca Cola",
            sku="PRD-001",
            price=Decimal("1500.00"),
        )

    def _auth(self, username):
        login = self.client.post(
            "/api/v1/auth/login/",
            {"username": username, "password": PASSWORD},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}")

    def _create_order(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "customer": self.customer.id,
                "items": [{"product": self.product.id, "quantity": "2.00"}],
                "delivery_fee": "0.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response.data["data"]

    def test_list_requires_authentication(self):
        response = self.client.get("/api/v1/payments/")
        self.assertEqual(response.status_code, 401)

    def test_partial_payment_updates_derived_state(self):
        order = self._create_order()
        self.assertEqual(order["total_amount"], "3000.00")
        first = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "1000.00", "method": "cash", "reference_number": "R-1"},
            format="json",
        )
        self.assertEqual(first.status_code, 201)
        detail = self.client.get(f"/api/v1/orders/{order['id']}/")
        self.assertEqual(detail.data["data"]["total_paid"], "1000.00")
        self.assertEqual(detail.data["data"]["remaining_balance"], "2000.00")
        self.assertEqual(detail.data["data"]["payment_status"], "partial")

        second = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "2000.00", "method": "kpay", "reference_number": "R-2"},
            format="json",
        )
        self.assertEqual(second.status_code, 201)
        paid = self.client.get(f"/api/v1/orders/{order['id']}/")
        self.assertEqual(paid.data["data"]["payment_status"], "paid")
        self.assertEqual(paid.data["data"]["remaining_balance"], "0.00")

        history = self.client.get(f"/api/v1/orders/{order['id']}/payments/")
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.data["data"]), 2)

        listed = self.client.get("/api/v1/payments/", {"order": order["id"]})
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.data["meta"]["count"], 2)

    def test_overpay_is_rejected(self):
        order = self._create_order()
        response = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "3000.01", "method": "aya_pay"},
            format="json",
        )
        self.assertEqual(response.status_code, 409)
        self.assertFalse(response.data["success"])
        self.assertEqual(Payment.objects.filter(order_id=order["id"]).count(), 0)

    def test_second_payment_cannot_exceed_remaining_balance(self):
        order = self._create_order()
        first = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "2500.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(first.status_code, 201)
        over = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "600.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(over.status_code, 409)

    def test_cancelled_order_rejects_payment(self):
        order = self._create_order()
        cancelled = self.client.post(f"/api/v1/orders/{order['id']}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        response = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "1000.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(response.status_code, 409)

    def test_delivery_staff_can_read_history_but_cannot_record_payment(self):
        order = self._create_order()
        created = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "500.00", "method": "cash"},
            format="json",
        )
        payment_id = created.data["data"]["id"]
        self._auth("delivery_user")
        listed = self.client.get("/api/v1/payments/")
        self.assertEqual(listed.status_code, 200)
        detail = self.client.get(f"/api/v1/payments/{payment_id}/")
        self.assertEqual(detail.status_code, 200)
        blocked = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "100.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)

    def test_amount_must_be_greater_than_zero(self):
        order = self._create_order()
        response = self.client.post(
            f"/api/v1/orders/{order['id']}/payments/",
            {"amount": "0.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("amount", response.data["errors"])

    def test_missing_payment_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/payments/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("message", response.data)
