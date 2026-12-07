from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.orders.models import Order, OrderItem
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


class ProductAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)
        self.product = Product.objects.create(
            name="Coca Cola",
            sku="PRD-001",
            price=Decimal("1500.00"),
        )
        Product.objects.create(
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

    def test_list_requires_authentication(self):
        response = self.client.get("/api/v1/products/")
        self.assertEqual(response.status_code, 401)

    def test_staff_can_create_and_retrieve_product(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/products/",
            {"name": "Pepsi", "sku": "PRD-002", "price": "1500.00"},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        product_id = created.data["data"]["id"]
        detail = self.client.get(f"/api/v1/products/{product_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["data"]["sku"], "PRD-002")

    def test_duplicate_sku_is_rejected(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/products/",
            {"name": "Copy", "sku": "PRD-001", "price": "1500.00"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.data["success"])
        self.assertIn("sku", response.data["errors"])

    def test_price_must_be_greater_than_zero(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/products/",
            {"name": "Free Item", "sku": "PRD-FREE", "price": "0"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("price", response.data["errors"])

    def test_delivery_staff_can_read_but_cannot_write(self):
        self._auth("delivery_user")
        listed = self.client.get("/api/v1/products/")
        self.assertEqual(listed.status_code, 200)
        created = self.client.post(
            "/api/v1/products/",
            {"name": "Blocked", "sku": "PRD-BLOCK", "price": "1000.00"},
            format="json",
        )
        self.assertEqual(created.status_code, 403)

    def test_search_filter_and_pagination(self):
        self._auth("staff_user")
        search = self.client.get("/api/v1/products/", {"search": "Coca"})
        self.assertEqual(search.status_code, 200)
        skus = [item["sku"] for item in search.data["data"]]
        self.assertIn("PRD-001", skus)

        inactive = self.client.get("/api/v1/products/", {"is_active": "false"})
        self.assertTrue(all(item["is_active"] is False for item in inactive.data["data"]))

        paged = self.client.get("/api/v1/products/", {"page_size": 1})
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_staff_can_update_and_deactivate_product(self):
        self._auth("staff_user")
        response = self.client.patch(
            f"/api/v1/products/{self.product.id}/",
            {"price": "1800.00", "is_active": False},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["price"], "1800.00")
        self.assertFalse(response.data["data"]["is_active"])

    def test_delete_product_with_order_items_returns_409(self):
        customer = Customer.objects.create(name="Aung Aung", phone="09111111111")
        order = Order.objects.create(
            order_number="ED-TEST-0002",
            customer=customer,
            status="pending",
            subtotal=Decimal("1500.00"),
            total_amount=Decimal("1500.00"),
        )
        OrderItem.objects.create(
            order=order,
            product=self.product,
            product_name=self.product.name,
            quantity=Decimal("1.00"),
            unit_price=self.product.price,
            subtotal=self.product.price,
        )
        self._auth("staff_user")
        response = self.client.delete(f"/api/v1/products/{self.product.id}/")
        self.assertEqual(response.status_code, 409)
        self.assertTrue(Product.objects.filter(pk=self.product.id).exists())

    def test_missing_product_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/products/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("message", response.data)
