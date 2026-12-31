from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.orders.models import Order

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


class CustomerAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = make_user("admin_user", Role.ADMIN)
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)
        self.customer = Customer.objects.create(
            name="Aung Aung",
            phone="09111111111",
            address="Sanchaung",
        )
        Customer.objects.create(
            name="Inactive Customer",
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
        response = self.client.get("/api/v1/customers/")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])

    def test_staff_can_create_and_retrieve_customer(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/customers/",
            {"name": "Su Su", "phone": "09333333333", "address": "Kamayut"},
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertTrue(created.data["success"])
        customer_id = created.data["data"]["id"]

        detail = self.client.get(f"/api/v1/customers/{customer_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["data"]["name"], "Su Su")
        self.assertEqual(detail.data["data"]["city"], "Yangon")
        self.assertEqual(detail.data["data"]["township"], "Yangon")

    def test_staff_can_create_customer_with_city_and_township(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Mya Mya",
                "phone": "09888881111",
                "address": "No. 12",
                "city": "Mandalay",
                "township": "Chanayethazan",
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["data"]["city"], "Mandalay")
        self.assertEqual(created.data["data"]["township"], "Chanayethazan")

        blank = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Blank Place",
                "phone": "09888882222",
                "city": "",
                "township": "",
            },
            format="json",
        )
        self.assertEqual(blank.status_code, 201)
        self.assertEqual(blank.data["data"]["city"], "Yangon")
        self.assertEqual(blank.data["data"]["township"], "Yangon")

    def test_customer_city_and_township_must_match_known_lists(self):
        self._auth("staff_user")
        unknown_city = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Bad City",
                "phone": "09888883333",
                "city": "NotACity",
                "township": "Yangon",
            },
            format="json",
        )
        self.assertEqual(unknown_city.status_code, 400)
        self.assertIn("city", unknown_city.data["errors"])

        mismatched = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Bad Township",
                "phone": "09888884444",
                "city": "Mandalay",
                "township": "Sanchaung",
            },
            format="json",
        )
        self.assertEqual(mismatched.status_code, 400)
        self.assertIn("township", mismatched.data["errors"])

        xss = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Script City",
                "phone": "09888885555",
                "city": "<script>alert(1)</script>",
                "township": "Yangon",
            },
            format="json",
        )
        self.assertEqual(xss.status_code, 400)
        self.assertIn("city", xss.data["errors"])

    def test_staff_can_create_and_search_customer_phone2(self):
        self._auth("staff_user")
        created = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Receiver Two",
                "phone": "09555555555",
                "phone2": "09666666666",
                "address": "Tamwe",
            },
            format="json",
        )
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.data["data"]["phone2"], "09666666666")

        patched = self.client.patch(
            f"/api/v1/customers/{created.data['data']['id']}/",
            {"phone2": "09777777777"},
            format="json",
        )
        self.assertEqual(patched.status_code, 200)
        self.assertEqual(patched.data["data"]["phone2"], "09777777777")

        search = self.client.get("/api/v1/customers/", {"search": "09777777777"})
        self.assertEqual(search.status_code, 200)
        names = [item["name"] for item in search.data["data"]]
        self.assertIn("Receiver Two", names)

    def test_delivery_staff_can_read_but_cannot_write(self):
        self._auth("delivery_user")
        listed = self.client.get("/api/v1/customers/")
        self.assertEqual(listed.status_code, 200)
        created = self.client.post(
            "/api/v1/customers/",
            {"name": "Blocked", "phone": "09444444444"},
            format="json",
        )
        self.assertEqual(created.status_code, 403)

    def test_search_filter_and_pagination(self):
        self._auth("staff_user")
        search = self.client.get("/api/v1/customers/", {"search": "Aung"})
        self.assertEqual(search.status_code, 200)
        names = [item["name"] for item in search.data["data"]]
        self.assertIn("Aung Aung", names)

        inactive = self.client.get("/api/v1/customers/", {"is_active": "false"})
        self.assertEqual(inactive.status_code, 200)
        self.assertTrue(all(item["is_active"] is False for item in inactive.data["data"]))

        paged = self.client.get("/api/v1/customers/", {"page_size": 1})
        self.assertEqual(paged.status_code, 200)
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertIn("meta", paged.data)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_staff_can_update_and_deactivate_customer(self):
        self._auth("staff_user")
        response = self.client.patch(
            f"/api/v1/customers/{self.customer.id}/",
            {"note": "VIP", "is_active": False},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["note"], "VIP")
        self.assertFalse(response.data["data"]["is_active"])

    def test_delete_unused_customer(self):
        self._auth("staff_user")
        response = self.client.delete(f"/api/v1/customers/{self.customer.id}/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(Customer.objects.filter(pk=self.customer.id).exists())

    def test_delete_customer_with_orders_returns_409(self):
        Order.objects.create(
            order_number="ED-TEST-0001",
            customer=self.customer,
            status="pending",
            subtotal=Decimal("1000.00"),
            total_amount=Decimal("1000.00"),
        )
        self._auth("staff_user")
        response = self.client.delete(f"/api/v1/customers/{self.customer.id}/")
        self.assertEqual(response.status_code, 409)
        self.assertFalse(response.data["success"])
        self.assertTrue(Customer.objects.filter(pk=self.customer.id).exists())

    def test_missing_customer_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/customers/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("errors", response.data)
        self.assertIn("message", response.data)
