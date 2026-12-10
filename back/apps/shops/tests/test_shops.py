from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from decimal import Decimal

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.orders.models import Order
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


class ShopAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = make_user("admin_user", Role.ADMIN)
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)
        self.shop = Shop.objects.create(
            name="Ezee Hub",
            phone="09111111111",
            address="Sanchaung",
        )
        Shop.objects.create(
            name="Inactive Shop",
            phone="09222222222",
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
        response = self.client.get("/api/v1/shops/")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])

    def test_staff_can_create_and_retrieve_shop(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/shops/",
            {"name": "Junior", "phone": "09333333333", "address": "Kamayut"},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertTrue(created.data["success"])
        shop_id = created.data["data"]["id"]

        detail = self.client.get(f"/api/v1/shops/{shop_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["data"]["name"], "Junior")

    def test_staff_can_create_shop_without_phone(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/shops/",
            {"name": "NuAura"},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["data"]["phone"], "")

    def test_staff_can_create_shop_with_myanmar_text(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/shops/",
            {
                "name": "ရန်ကုန်ဆိုင်",
                "phone": "09444444444",
                "address": "ဗဟန်းမြို့နယ်",
                "note": "မှတ်ချက် စမ်းသပ်",
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201, created.data)
        self.assertEqual(created.data["data"]["name"], "ရန်ကုန်ဆိုင်")
        self.assertEqual(created.data["data"]["address"], "ဗဟန်းမြို့နယ်")
        self.assertEqual(created.data["data"]["note"], "မှတ်ချက် စမ်းသပ်")

    def test_delivery_staff_can_read_but_cannot_write(self):
        self._auth("delivery_user")
        listed = self.client.get("/api/v1/shops/")
        self.assertEqual(listed.status_code, 200)
        created = self.client.post(
            "/api/v1/shops/",
            {"name": "Blocked"},
            format="json",
        )
        self.assertEqual(created.status_code, 403)

    def test_search_filter_and_pagination(self):
        self._auth("staff_user")
        search = self.client.get("/api/v1/shops/", {"search": "Ezee"})
        self.assertEqual(search.status_code, 200)
        names = [item["name"] for item in search.data["data"]]
        self.assertIn("Ezee Hub", names)

        inactive = self.client.get("/api/v1/shops/", {"is_active": "false"})
        self.assertEqual(inactive.status_code, 200)
        self.assertTrue(all(item["is_active"] is False for item in inactive.data["data"]))

        paged = self.client.get("/api/v1/shops/", {"page_size": 1})
        self.assertEqual(paged.status_code, 200)
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertIn("meta", paged.data)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_staff_can_update_and_deactivate_shop(self):
        self._auth("staff_user")
        response = self.client.patch(
            f"/api/v1/shops/{self.shop.id}/",
            {"note": "Partner OS", "is_active": False},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["note"], "Partner OS")
        self.assertFalse(response.data["data"]["is_active"])

    def test_delete_soft_deactivates_shop(self):
        self._auth("staff_user")
        response = self.client.delete(f"/api/v1/shops/{self.shop.id}/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])
        self.assertFalse(response.data["data"]["is_active"])
        self.shop.refresh_from_db()
        self.assertTrue(Shop.objects.filter(pk=self.shop.id).exists())
        self.assertFalse(self.shop.is_active)

    def test_delete_shop_with_orders_soft_deletes(self):
        customer = Customer.objects.create(name="Receiver", phone="09777777777")
        Order.objects.create(
            order_number="ED-SHOP-0001",
            shop=self.shop,
            customer=customer,
            status="pending",
            original_amount=Decimal("1000.00"),
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
        )
        self._auth("staff_user")
        response = self.client.delete(f"/api/v1/shops/{self.shop.id}/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])
        self.assertFalse(response.data["data"]["is_active"])
        self.shop.refresh_from_db()
        self.assertTrue(Shop.objects.filter(pk=self.shop.id).exists())
        self.assertFalse(self.shop.is_active)

    def test_missing_shop_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/shops/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("errors", response.data)
        self.assertIn("message", response.data)
