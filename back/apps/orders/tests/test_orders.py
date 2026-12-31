from decimal import Decimal
from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from PIL import Image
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
        self.admin = make_user("admin_user", Role.ADMIN)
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
            "delivery_date": "2026-11-03",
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
            "delivery_date": "2026-11-03",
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
        self.assertEqual(data["pickup_date"], "2026-11-02")
        self.assertEqual(data["delivery_date"], "2026-11-03")
        self.assertEqual(data["original_amount"], "40800.00")
        self.assertEqual(data["delivery_fee"], "4500.00")
        self.assertEqual(data["total_amount"], "45300.00")
        self.assertEqual(data["payment_type"], "cash_paid")
        self.assertEqual(data["fulfillment_channel"], "delivery")
        self.assertEqual(data["items"], [])
        self.assertEqual(data["payment_status"], "unpaid")

    def test_create_royal_channel_stores_royal_amount_without_changing_collect(self):
        self._auth("staff_user")
        response = self._create_courier_job(
            fulfillment_channel="royal",
            royal_amount="3500.00",
        )
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertEqual(data["fulfillment_channel"], "royal")
        self.assertEqual(data["royal_amount"], "3500.00")
        self.assertEqual(data["original_amount"], "40800.00")
        self.assertEqual(data["delivery_fee"], "4500.00")
        self.assertEqual(data["total_amount"], "45300.00")

    def test_create_requires_shop_and_customer(self):
        self._auth("staff_user")
        missing_shop = self.client.post(
            "/api/v1/orders/",
            {
                "customer": self.customer.id,
                "original_amount": "1000.00",
                "delivery_fee": "500.00",
            },
            format="json",
        )
        self.assertEqual(missing_shop.status_code, 400)

        missing_customer = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "original_amount": "1000.00",
                "delivery_fee": "500.00",
            },
            format="json",
        )
        self.assertEqual(missing_customer.status_code, 400)

    def test_create_courier_job_with_typed_receiver(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "receiver_name": "မောင်မောင်",
                "receiver_phone": "09998887766",
                "receiver_phone2": "09991112233",
                "receiver_address": "စမ်းချောင်း၊ ရန်ကုန်",
                "receiver_city": "Yangon",
                "receiver_township": "Sanchaung",
                "delivery_date": "2026-11-03",
                "original_amount": "10000.00",
                "delivery_fee": "2000.00",
                "payment_type": "cash_paid",
                "fulfillment_channel": "delivery",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        data = response.data["data"]
        self.assertEqual(data["customer"]["name"], "မောင်မောင်")
        self.assertEqual(data["customer"]["phone"], "09998887766")
        self.assertEqual(data["customer"]["phone2"], "09991112233")
        self.assertEqual(data["customer"]["address"], "စမ်းချောင်း၊ ရန်ကုန်")
        self.assertEqual(data["customer"]["city"], "Yangon")
        self.assertEqual(data["customer"]["township"], "Sanchaung")
        created = Customer.objects.get(phone="09998887766")
        self.assertEqual(created.name, "မောင်မောင်")
        self.assertEqual(created.phone2, "09991112233")
        self.assertEqual(created.address, "စမ်းချောင်း၊ ရန်ကုန်")
        self.assertEqual(created.city, "Yangon")
        self.assertEqual(created.township, "Sanchaung")

    def test_create_typed_receiver_defaults_city_and_township(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "receiver_name": "Default Place",
                "receiver_phone": "09990000001",
                "delivery_date": "2026-11-03",
                "original_amount": "1000.00",
                "delivery_fee": "500.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        data = response.data["data"]
        self.assertEqual(data["customer"]["city"], "Yangon")
        self.assertEqual(data["customer"]["township"], "Yangon")

    def test_create_typed_receiver_rejects_unknown_city_or_township(self):
        self._auth("staff_user")
        unknown_city = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "receiver_name": "Bad City",
                "receiver_phone": "09990000002",
                "receiver_city": "NotACity",
                "receiver_township": "Yangon",
                "delivery_date": "2026-11-03",
                "original_amount": "1000.00",
                "delivery_fee": "500.00",
            },
            format="json",
        )
        self.assertEqual(unknown_city.status_code, 400)
        self.assertIn("receiver_city", unknown_city.data["errors"])

        mismatched = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "receiver_name": "Bad Township",
                "receiver_phone": "09990000003",
                "receiver_city": "Yangon",
                "receiver_township": "Chanayethazan",
                "delivery_date": "2026-11-03",
                "original_amount": "1000.00",
                "delivery_fee": "500.00",
            },
            format="json",
        )
        self.assertEqual(mismatched.status_code, 400)
        self.assertIn("receiver_township", mismatched.data["errors"])

    def test_create_typed_receiver_reuses_existing_phone(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/orders/",
            {
                "shop": self.shop.id,
                "receiver_name": "Updated Name",
                "receiver_phone": self.customer.phone,
                "receiver_phone2": "09777777777",
                "receiver_address": "တမွေ၊ ရန်ကုန်",
                "receiver_city": "Yangon",
                "receiver_township": "Tamwe",
                "delivery_date": "2026-11-03",
                "original_amount": "1000.00",
                "delivery_fee": "500.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201, response.data)
        data = response.data["data"]
        self.assertEqual(data["customer"]["id"], self.customer.id)
        self.assertEqual(data["customer"]["name"], "Updated Name")
        self.assertEqual(data["customer"]["phone2"], "09777777777")
        self.assertEqual(data["customer"]["address"], "တမွေ၊ ရန်ကုန်")
        self.assertEqual(data["customer"]["city"], "Yangon")
        self.assertEqual(data["customer"]["township"], "Tamwe")
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.name, "Updated Name")
        self.assertEqual(self.customer.phone2, "09777777777")
        self.assertEqual(self.customer.address, "တမွေ၊ ရန်ကုန်")
        self.assertEqual(self.customer.city, "Yangon")
        self.assertEqual(self.customer.township, "Tamwe")
        self.assertEqual(Customer.objects.filter(phone=self.customer.phone).count(), 1)

    def test_create_uses_explicit_total_amount(self):
        self._auth("staff_user")
        response = self._create_courier_job(
            payment_type="package_only",
            fulfillment_channel="freelance",
            total_amount="50000.00",
            delivery_date=None,
        )
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertEqual(data["payment_type"], "package_only")
        self.assertEqual(data["fulfillment_channel"], "freelance")
        self.assertEqual(data["total_amount"], "50000.00")
        self.assertIsNone(data["delivery_date"])

    def test_create_requires_delivery_date_when_channel_is_delivery(self):
        self._auth("staff_user")
        response = self._create_courier_job(delivery_date=None)
        self.assertEqual(response.status_code, 400)
        self.assertIn("delivery_date", response.data["errors"])

    def test_update_requires_delivery_date_when_switching_to_delivery(self):
        self._auth("admin_user")
        created = self._create_courier_job(
            fulfillment_channel="royal",
            delivery_date=None,
        )
        self.assertEqual(created.status_code, 201)
        order_id = created.data["data"]["id"]

        missing = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {"fulfillment_channel": "delivery"},
            format="json",
        )
        self.assertEqual(missing.status_code, 400)
        self.assertIn("delivery_date", missing.data["errors"])

        ok = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {
                "fulfillment_channel": "delivery",
                "delivery_date": "2026-11-05",
            },
            format="json",
        )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.data["data"]["delivery_date"], "2026-11-05")
        self.assertEqual(ok.data["data"]["fulfillment_channel"], "delivery")

    def test_create_rejects_empty_items_array(self):
        self._auth("staff_user")
        response = self._create_courier_job(items=[])
        self.assertEqual(response.status_code, 400)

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

        by_shop = self.client.get("/api/v1/orders/", {"shop": self.shop.id})
        self.assertTrue(all(item["shop"]["id"] == self.shop.id for item in by_shop.data["data"]))

        by_pay = self.client.get("/api/v1/orders/", {"payment_type": "cash_paid"})
        self.assertTrue(
            all(item["payment_type"] == "cash_paid" for item in by_pay.data["data"])
        )

        unpaid = self.client.get("/api/v1/orders/", {"payment_status": "unpaid"})
        self.assertTrue(all(item["payment_status"] == "unpaid" for item in unpaid.data["data"]))

        paged = self.client.get("/api/v1/orders/", {"page_size": 1})
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_list_can_exclude_cancelled_status(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        cancel = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancel.status_code, 200)

        active = self.client.get("/api/v1/orders/", {"exclude_status": "cancelled"})
        self.assertEqual(active.status_code, 200)
        self.assertTrue(
            all(item["status"] != "cancelled" for item in active.data["data"])
        )
        self.assertFalse(any(item["id"] == order_id for item in active.data["data"]))

        cancelled_only = self.client.get("/api/v1/orders/", {"status": "cancelled"})
        self.assertTrue(any(item["id"] == order_id for item in cancelled_only.data["data"]))

    def test_list_status_query_rejects_invalid_and_sql_injection(self):
        self._auth("admin_user")
        self._create_courier_job()

        ok = self.client.get("/api/v1/orders/", {"status": "pending"})
        self.assertEqual(ok.status_code, 200)

        for payload in (
            "' OR 1=1--",
            "pending; DROP TABLE orders;--",
            "<script>alert(1)</script>",
            "not-a-status",
            "x" * 40,
        ):
            response = self.client.get("/api/v1/orders/", {"status": payload})
            self.assertEqual(response.status_code, 400, payload)
            self.assertFalse(response.data["success"])
            self.assertIn("status", response.data["errors"])

        exclude_bad = self.client.get(
            "/api/v1/orders/",
            {"exclude_status": "cancelled OR 1=1"},
        )
        self.assertEqual(exclude_bad.status_code, 400)
        self.assertIn("exclude_status", exclude_bad.data["errors"])

    def test_order_stats_total_revenue_sums_cash_delivery_fees(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        delivery_fee = created.data["data"]["delivery_fee"]

        before = self.client.get("/api/v1/orders/stats/")
        self.assertEqual(before.status_code, 200)
        self.assertEqual(Decimal(before.data["data"]["total_revenue"]), Decimal("0.00"))

        paid = self.client.post(
            f"/api/v1/orders/{order_id}/payments/",
            {"amount": delivery_fee, "method": "cash"},
            format="json",
        )
        self.assertEqual(paid.status_code, 201)

        after = self.client.get("/api/v1/orders/stats/")
        self.assertEqual(after.status_code, 200)
        self.assertEqual(
            Decimal(after.data["data"]["total_revenue"]),
            Decimal(delivery_fee),
        )

        kpay_job = self._create_courier_job()
        kpay_id = kpay_job.data["data"]["id"]
        kpay_fee = kpay_job.data["data"]["delivery_fee"]
        kpay = self.client.post(
            f"/api/v1/orders/{kpay_id}/payments/",
            {"amount": kpay_fee, "method": "kpay"},
            format="json",
        )
        self.assertEqual(kpay.status_code, 201)

        still = self.client.get("/api/v1/orders/stats/")
        self.assertEqual(
            Decimal(still.data["data"]["total_revenue"]),
            Decimal(delivery_fee),
        )

    def test_order_stats_outstanding_debt_sums_unsettled_original_amounts(self):
        self._auth("admin_user")
        pending = self._create_courier_job(original_amount="10000.00")
        shipping = self._create_courier_job(original_amount="20000.00")
        completed = self._create_courier_job(original_amount="30000.00")
        cancelled = self._create_courier_job(original_amount="40000.00")
        settled = self._create_courier_job(original_amount="50000.00")
        self.assertEqual(pending.status_code, 201)
        self.assertEqual(shipping.status_code, 201)
        self.assertEqual(completed.status_code, 201)
        self.assertEqual(cancelled.status_code, 201)
        self.assertEqual(settled.status_code, 201)

        ship_id = shipping.data["data"]["id"]
        done_id = completed.data["data"]["id"]
        cancel_id = cancelled.data["data"]["id"]
        settled_id = settled.data["data"]["id"]

        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{ship_id}/status/",
                {"status": "shipping"},
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{done_id}/status/",
                {"status": "completed"},
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{cancel_id}/status/",
                {"status": "cancelled"},
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.patch(
                f"/api/v1/orders/{settled_id}/",
                {"cash_paid_at": "2026-12-08", "cash_paid_amount": "50000.00"},
                format="json",
            ).status_code,
            200,
        )

        stats = self.client.get("/api/v1/orders/stats/")
        self.assertEqual(stats.status_code, 200)
        # pending + shipping + completed unsettled original amounts; cancelled/settled excluded
        self.assertEqual(
            Decimal(stats.data["data"]["outstanding_debt"]),
            Decimal(pending.data["data"]["original_amount"])
            + Decimal(shipping.data["data"]["original_amount"])
            + Decimal(completed.data["data"]["original_amount"]),
        )

    def test_order_stats_total_collect_amount_excludes_cancelled(self):
        self._auth("admin_user")
        active = self._create_courier_job(total_amount="10000.00")
        completed = self._create_courier_job(total_amount="20000.00")
        cancelled = self._create_courier_job(total_amount="40000.00")
        self.assertEqual(active.status_code, 201)
        self.assertEqual(completed.status_code, 201)
        self.assertEqual(cancelled.status_code, 201)

        done_id = completed.data["data"]["id"]
        cancel_id = cancelled.data["data"]["id"]
        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{done_id}/status/",
                {"status": "completed"},
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{cancel_id}/status/",
                {"status": "cancelled"},
                format="json",
            ).status_code,
            200,
        )

        stats = self.client.get("/api/v1/orders/stats/")
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(
            Decimal(stats.data["data"]["total_collect_amount"]),
            Decimal(active.data["data"]["total_amount"])
            + Decimal(completed.data["data"]["total_amount"]),
        )

    def test_order_stats_total_royal_charges_sums_active_royal_amounts(self):
        self._auth("admin_user")
        delivery = self._create_courier_job(royal_amount="999.00")
        royal = self._create_courier_job(
            fulfillment_channel="royal",
            royal_amount="3500.00",
        )
        royal_done = self._create_courier_job(
            fulfillment_channel="royal",
            royal_amount="2800.00",
        )
        royal_cancelled = self._create_courier_job(
            fulfillment_channel="royal",
            royal_amount="4100.00",
        )
        self.assertEqual(delivery.status_code, 201)
        self.assertEqual(royal.status_code, 201)
        self.assertEqual(royal_done.status_code, 201)
        self.assertEqual(royal_cancelled.status_code, 201)

        done_id = royal_done.data["data"]["id"]
        cancel_id = royal_cancelled.data["data"]["id"]
        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{done_id}/status/",
                {"status": "completed"},
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            self.client.post(
                f"/api/v1/orders/{cancel_id}/status/",
                {"status": "cancelled"},
                format="json",
            ).status_code,
            200,
        )

        stats = self.client.get("/api/v1/orders/stats/")
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(
            Decimal(stats.data["data"]["total_royal_charges"]),
            Decimal("3500.00") + Decimal("2800.00"),
        )

    def test_list_and_stats_filter_by_created_date_range(self):
        from datetime import datetime, timezone

        self._auth("admin_user")
        nov = self._create_courier_job(total_amount="10000.00")
        dec = self._create_courier_job(total_amount="20000.00")
        nov_royal = self._create_courier_job(
            fulfillment_channel="royal",
            royal_amount="1500.00",
        )
        dec_royal = self._create_courier_job(
            fulfillment_channel="royal",
            royal_amount="2700.00",
        )
        self.assertEqual(nov.status_code, 201)
        self.assertEqual(dec.status_code, 201)
        self.assertEqual(nov_royal.status_code, 201)
        self.assertEqual(dec_royal.status_code, 201)

        Order.objects.filter(pk=nov.data["data"]["id"]).update(
            created_at=datetime(2026, 11, 15, 12, 0, tzinfo=timezone.utc),
        )
        Order.objects.filter(pk=dec.data["data"]["id"]).update(
            created_at=datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc),
        )
        Order.objects.filter(pk=nov_royal.data["data"]["id"]).update(
            created_at=datetime(2026, 11, 16, 12, 0, tzinfo=timezone.utc),
        )
        Order.objects.filter(pk=dec_royal.data["data"]["id"]).update(
            created_at=datetime(2026, 12, 11, 12, 0, tzinfo=timezone.utc),
        )

        listed = self.client.get(
            "/api/v1/orders/",
            {"created_from": "2026-12-01", "created_to": "2026-12-31"},
        )
        self.assertEqual(listed.status_code, 200)
        ids = {row["id"] for row in listed.data["data"]}
        self.assertIn(dec.data["data"]["id"], ids)
        self.assertIn(dec_royal.data["data"]["id"], ids)
        self.assertNotIn(nov.data["data"]["id"], ids)
        self.assertNotIn(nov_royal.data["data"]["id"], ids)

        stats = self.client.get(
            "/api/v1/orders/stats/",
            {"created_from": "2026-12-01", "created_to": "2026-12-31"},
        )
        self.assertEqual(stats.status_code, 200)
        self.assertEqual(
            Decimal(stats.data["data"]["total_collect_amount"]),
            Decimal(dec.data["data"]["total_amount"])
            + Decimal(dec_royal.data["data"]["total_amount"]),
        )
        self.assertEqual(
            Decimal(stats.data["data"]["outstanding_debt"]),
            Decimal(dec.data["data"]["original_amount"])
            + Decimal(dec_royal.data["data"]["original_amount"]),
        )
        self.assertEqual(
            Decimal(stats.data["data"]["total_royal_charges"]),
            Decimal("2700.00"),
        )

    def test_status_can_change_to_any_value(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]

        skipped = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "shipping"},
            format="json",
        )
        self.assertEqual(skipped.status_code, 200)
        self.assertEqual(skipped.data["data"]["status"], "shipping")

        cancelled = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data["data"]["status"], "cancelled")

        reopened = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "pending"},
            format="json",
        )
        self.assertEqual(reopened.status_code, 200)
        self.assertEqual(reopened.data["data"]["status"], "pending")

        completed = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "completed"},
            format="json",
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.data["data"]["status"], "completed")

    def test_cancel_allowed_from_non_completed_status(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        cancelled = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data["data"]["status"], "cancelled")

    def test_cancel_rejected_when_completed(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        completed = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "completed"},
            format="json",
        )
        self.assertEqual(completed.status_code, 200)
        self.assertEqual(completed.data["data"]["status"], "completed")

        cancelled = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancelled.status_code, 409)
        self.assertEqual(
            cancelled.data["message"],
            "Completed orders cannot be cancelled.",
        )

        via_status = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "cancelled"},
            format="json",
        )
        self.assertEqual(via_status.status_code, 409)
        self.assertEqual(
            via_status.data["message"],
            "Completed orders cannot be cancelled.",
        )

        detail = self.client.get(f"/api/v1/orders/{order_id}/")
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data["data"]["status"], "completed")

    def test_courier_charge_edits_before_shipping(self):
        self._auth("admin_user")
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

    def test_settlement_fields_can_be_patched(self):
        self._auth("admin_user")
        created = self._create_courier_job(fulfillment_channel="royal")
        order_id = created.data["data"]["id"]
        updated = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {
                "cash_paid_at": "2026-12-08",
                "cash_paid_amount": "40800.00",
                "royal_amount": "45300.00",
                "royal_receive_date": "2026-12-09",
                "royal_payment_status": "received",
                "royal_receive_amount": "45000.00",
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        data = updated.data["data"]
        self.assertEqual(data["cash_paid_at"], "2026-12-08")
        self.assertEqual(data["cash_paid_amount"], "40800.00")
        self.assertEqual(data["royal_amount"], "45300.00")
        self.assertEqual(data["royal_receive_date"], "2026-12-09")
        self.assertEqual(data["royal_payment_status"], "received")
        self.assertEqual(data["royal_receive_amount"], "45000.00")

    def test_charge_edits_allowed_after_shipping(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        for status_name in ("confirmed", "processing", "shipping"):
            response = self.client.post(
                f"/api/v1/orders/{order_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
        updated = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {"delivery_fee": "1000.00"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200, updated.data)
        self.assertEqual(updated.data["data"]["delivery_fee"], "1000.00")
        self.assertTrue(Order.objects.filter(pk=order_id, status="shipping").exists())

    def test_update_receiver_fields_on_order(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        updated = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {
                "receiver_name": "Su Su",
                "receiver_phone": "09990001122",
                "receiver_phone2": "09990003344",
                "receiver_address": "Bahan",
                "receiver_city": "Yangon",
                "receiver_township": "Bahan",
                "original_amount": "50000.00",
                "note": "Updated job",
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200, updated.data)
        data = updated.data["data"]
        self.assertEqual(data["customer"]["name"], "Su Su")
        self.assertEqual(data["customer"]["phone"], "09990001122")
        self.assertEqual(data["customer"]["phone2"], "09990003344")
        self.assertEqual(data["customer"]["address"], "Bahan")
        self.assertEqual(data["customer"]["city"], "Yangon")
        self.assertEqual(data["customer"]["township"], "Bahan")
        self.assertEqual(data["original_amount"], "50000.00")
        self.assertEqual(data["note"], "Updated job")

    def test_cannot_update_order_when_linked_shop_is_inactive(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "confirmed"},
            format="json",
        )
        self.shop.is_active = False
        self.shop.save(update_fields=["is_active", "updated_at"])

        patched = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {"shop": self.shop.id, "note": "same inactive shop"},
            format="json",
        )
        self.assertEqual(patched.status_code, 400, patched.data)
        self.assertIn("shop", patched.data["errors"])

        completed = self.client.post(
            f"/api/v1/orders/{order_id}/status/",
            {"status": "completed"},
            format="json",
        )
        self.assertEqual(completed.status_code, 400, completed.data)
        self.assertIn("shop", completed.data["errors"])

    def test_missing_order_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/orders/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("message", response.data)

    def _make_photo(self, name="parcel.jpg", image_format="JPEG", content_type="image/jpeg"):
        buffer = BytesIO()
        Image.new("RGB", (32, 32), color=(20, 120, 200)).save(buffer, format=image_format)
        return SimpleUploadedFile(name, buffer.getvalue(), content_type=content_type)

    def test_parcel_photo_upload_replace_and_delete(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]
        self.assertIsNone(created.data["data"]["parcel_photo"])

        uploaded = self.client.post(
            f"/api/v1/orders/{order_id}/parcel-photo/",
            {"parcel_photo": self._make_photo()},
            format="multipart",
        )
        self.assertEqual(uploaded.status_code, 200, uploaded.data)
        self.assertTrue(uploaded.data["data"]["parcel_photo"])

        replaced = self.client.post(
            f"/api/v1/orders/{order_id}/parcel-photo/",
            {"parcel_photo": self._make_photo(name="parcel.png", image_format="PNG", content_type="image/png")},
            format="multipart",
        )
        self.assertEqual(replaced.status_code, 200, replaced.data)
        self.assertTrue(replaced.data["data"]["parcel_photo"])

        deleted = self.client.delete(f"/api/v1/orders/{order_id}/parcel-photo/")
        self.assertEqual(deleted.status_code, 200, deleted.data)
        self.assertIsNone(deleted.data["data"]["parcel_photo"])

    def test_parcel_photo_rejects_non_image_and_non_admin(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]

        rejected = self.client.post(
            f"/api/v1/orders/{order_id}/parcel-photo/",
            {
                "parcel_photo": SimpleUploadedFile(
                    "notes.pdf",
                    b"%PDF-1.4 fake",
                    content_type="application/pdf",
                )
            },
            format="multipart",
        )
        self.assertEqual(rejected.status_code, 400)

        self._auth("staff_user")
        staff_blocked = self.client.post(
            f"/api/v1/orders/{order_id}/parcel-photo/",
            {"parcel_photo": self._make_photo()},
            format="multipart",
        )
        self.assertEqual(staff_blocked.status_code, 403)

        self._auth("delivery_user")
        blocked = self.client.post(
            f"/api/v1/orders/{order_id}/parcel-photo/",
            {"parcel_photo": self._make_photo()},
            format="multipart",
        )
        self.assertEqual(blocked.status_code, 403)

    def test_staff_cannot_patch_order(self):
        self._auth("admin_user")
        created = self._create_courier_job()
        order_id = created.data["data"]["id"]

        self._auth("staff_user")
        blocked = self.client.patch(
            f"/api/v1/orders/{order_id}/",
            {"note": "staff edit"},
            format="json",
        )
        self.assertEqual(blocked.status_code, 403)

    def test_export_requires_authentication(self):
        response = self.client.get("/api/v1/orders/export/")
        self.assertEqual(response.status_code, 401)

    def test_export_returns_xlsx_attachment(self):
        from openpyxl import load_workbook

        from apps.orders.export import EXPORT_HEADERS, XLSX_CONTENT_TYPE

        self._auth("staff_user")
        created = self._create_courier_job()
        self.assertEqual(created.status_code, 201)
        order_number = created.data["data"]["order_number"]

        response = self.client.get("/api/v1/orders/export/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], XLSX_CONTENT_TYPE)
        self.assertIn("attachment;", response["Content-Disposition"])
        self.assertIn(".xlsx", response["Content-Disposition"])

        workbook = load_workbook(BytesIO(response.content))
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))
        self.assertEqual(rows[0], EXPORT_HEADERS)
        self.assertIn("City", EXPORT_HEADERS)
        self.assertIn("Township", EXPORT_HEADERS)
        exported = next(row for row in rows[1:] if row[0] == order_number)
        self.assertEqual(exported[EXPORT_HEADERS.index("City")], "Yangon")
        self.assertEqual(exported[EXPORT_HEADERS.index("Township")], "Yangon")
        numbers = [row[0] for row in rows[1:]]
        self.assertIn(order_number, numbers)

    def test_export_filters_by_status_and_shop(self):
        from openpyxl import load_workbook

        self._auth("admin_user")
        other_shop = Shop.objects.create(name="Other Hub", phone="09777777777")
        keep = self._create_courier_job()
        drop_status = self._create_courier_job()
        drop_shop = self._create_courier_job(shop=other_shop.id)
        self.assertEqual(keep.status_code, 201)
        self.assertEqual(drop_status.status_code, 201)
        self.assertEqual(drop_shop.status_code, 201)

        order_id = drop_status.data["data"]["id"]
        cancel = self.client.post(f"/api/v1/orders/{order_id}/cancel/")
        self.assertEqual(cancel.status_code, 200)

        response = self.client.get(
            "/api/v1/orders/export/",
            {
                "status": "pending",
                "shop": self.shop.id,
                "payment_type": "cash_paid",
                "fulfillment_channel": "delivery",
                "payment_status": "unpaid",
            },
        )
        self.assertEqual(response.status_code, 200)

        workbook = load_workbook(BytesIO(response.content))
        sheet = workbook.active
        rows = list(sheet.iter_rows(values_only=True))[1:]
        numbers = {row[0] for row in rows}
        self.assertIn(keep.data["data"]["order_number"], numbers)
        self.assertNotIn(drop_status.data["data"]["order_number"], numbers)
        self.assertNotIn(drop_shop.data["data"]["order_number"], numbers)

    def test_export_filters_by_created_date_range(self):
        from datetime import datetime, timezone

        from openpyxl import load_workbook

        self._auth("admin_user")
        nov = self._create_courier_job(note="nov export")
        dec = self._create_courier_job(note="dec export")
        self.assertEqual(nov.status_code, 201)
        self.assertEqual(dec.status_code, 201)

        Order.objects.filter(pk=nov.data["data"]["id"]).update(
            created_at=datetime(2026, 11, 15, 12, 0, tzinfo=timezone.utc),
        )
        Order.objects.filter(pk=dec.data["data"]["id"]).update(
            created_at=datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc),
        )

        response = self.client.get(
            "/api/v1/orders/export/",
            {"created_from": "2026-12-01", "created_to": "2026-12-31"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn(
            'filename="orders-20261201-20261231.xlsx"',
            response["Content-Disposition"],
        )

        workbook = load_workbook(BytesIO(response.content))
        sheet = workbook.active
        numbers = {row[0] for row in list(sheet.iter_rows(values_only=True))[1:]}
        self.assertIn(dec.data["data"]["order_number"], numbers)
        self.assertNotIn(nov.data["data"]["order_number"], numbers)
