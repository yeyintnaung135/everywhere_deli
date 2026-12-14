from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.deliveries.models import Delivery, DeliveryPayment, DeliveryStatus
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


class DeliveryAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery_user = make_user("delivery_user", Role.DELIVERY_STAFF)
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
                "delivery_fee": "2000.00",
                "delivery_date": "2026-12-15",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response.data["data"]

    def _assign_delivery(self, order, **overrides):
        payload = {
            "order": order["id"],
            "provider": "royal",
            "tracking_number": "RYL-1001",
            "rider_name": "Ko Ko",
            "rider_phone": "09888888888",
            "provider_charge": "2500.00",
            "note": "Assigned to Royal",
        }
        payload.update(overrides)
        return self.client.post("/api/v1/deliveries/", payload, format="json")

    def test_list_requires_authentication(self):
        response = self.client.get("/api/v1/deliveries/")
        self.assertEqual(response.status_code, 401)

    def test_assign_royal_delivery_with_tracking_and_charge(self):
        order = self._create_order()
        response = self._assign_delivery(order)
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertEqual(data["order"], order["id"])
        self.assertEqual(data["provider"], "royal")
        self.assertEqual(data["tracking_number"], "RYL-1001")
        self.assertEqual(data["rider_name"], "Ko Ko")
        self.assertEqual(data["provider_charge"], "2500.00")
        self.assertEqual(data["status"], DeliveryStatus.PENDING)
        self.assertEqual(data["payment_status"], "unpaid")
        self.assertEqual(data["remaining_charge"], "2500.00")
        self.assertEqual(Delivery.objects.filter(order_id=order["id"]).count(), 1)

    def test_one_delivery_per_order(self):
        order = self._create_order()
        first = self._assign_delivery(order)
        self.assertEqual(first.status_code, 201)
        duplicate = self._assign_delivery(order, tracking_number="RYL-1002")
        self.assertEqual(duplicate.status_code, 409)

    def test_cancelled_order_cannot_receive_delivery(self):
        order = self._create_order()
        cancelled = self.client.post(f"/api/v1/orders/{order['id']}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        response = self._assign_delivery(order)
        self.assertEqual(response.status_code, 409)

    def test_status_workflow_and_invalid_skip(self):
        order = self._create_order()
        created = self._assign_delivery(order, tracking_number="")
        delivery_id = created.data["data"]["id"]

        skipped = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/status/",
            {"status": "in_transit"},
            format="json",
        )
        self.assertEqual(skipped.status_code, 409)

        for status_name in ("assigned", "picked_up", "in_transit", "delivered"):
            response = self.client.post(
                f"/api/v1/deliveries/{delivery_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.data["data"]["status"], status_name)

        detail = self.client.get(f"/api/v1/deliveries/{delivery_id}/")
        self.assertIsNotNone(detail.data["data"]["assigned_at"])
        self.assertIsNotNone(detail.data["data"]["delivered_at"])

        cancelled = self.client.post(f"/api/v1/deliveries/{delivery_id}/cancel/")
        self.assertEqual(cancelled.status_code, 409)

    def test_failed_delivery_can_be_reassigned_or_returned(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        for status_name in ("assigned", "picked_up", "failed"):
            response = self.client.post(
                f"/api/v1/deliveries/{delivery_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
        returned = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/status/",
            {"status": "returned"},
            format="json",
        )
        self.assertEqual(returned.status_code, 200)
        self.assertEqual(returned.data["data"]["status"], "returned")

    def test_cancel_allowed_before_delivered(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        assigned = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/status/",
            {"status": "assigned"},
            format="json",
        )
        self.assertEqual(assigned.status_code, 200)
        cancelled = self.client.post(f"/api/v1/deliveries/{delivery_id}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        self.assertEqual(cancelled.data["data"]["status"], "cancelled")

    def test_search_filter_and_pagination(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        self.assertEqual(created.status_code, 201)
        search = self.client.get("/api/v1/deliveries/", {"search": "RYL-1001"})
        self.assertEqual(search.status_code, 200)
        tracking = [item["tracking_number"] for item in search.data["data"]]
        self.assertIn("RYL-1001", tracking)

        royal = self.client.get("/api/v1/deliveries/", {"provider": "royal"})
        self.assertTrue(all(item["provider"] == "royal" for item in royal.data["data"]))

        paged = self.client.get("/api/v1/deliveries/", {"page_size": 1})
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_list_filter_by_created_date_range(self):
        from datetime import datetime, timezone

        first_order = self._create_order()
        second_order = self._create_order()
        first = self._assign_delivery(first_order, tracking_number="RYL-OLD")
        second = self._assign_delivery(second_order, tracking_number="RYL-NEW")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 201)

        Delivery.objects.filter(pk=first.data["data"]["id"]).update(
            created_at=datetime(2026, 11, 15, 12, 0, tzinfo=timezone.utc),
        )
        Delivery.objects.filter(pk=second.data["data"]["id"]).update(
            created_at=datetime(2026, 12, 10, 12, 0, tzinfo=timezone.utc),
        )

        listed = self.client.get(
            "/api/v1/deliveries/",
            {"created_from": "2026-12-01", "created_to": "2026-12-31"},
        )
        self.assertEqual(listed.status_code, 200)
        ids = {row["id"] for row in listed.data["data"]}
        self.assertIn(second.data["data"]["id"], ids)
        self.assertNotIn(first.data["data"]["id"], ids)

    def test_partial_provider_payment_and_royal_aya_pay(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]

        first = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "1000.00", "method": "cash", "reference_number": "DP-1"},
            format="json",
        )
        self.assertEqual(first.status_code, 201)

        detail = self.client.get(f"/api/v1/deliveries/{delivery_id}/")
        self.assertEqual(detail.data["data"]["total_paid"], "1000.00")
        self.assertEqual(detail.data["data"]["remaining_charge"], "1500.00")
        self.assertEqual(detail.data["data"]["payment_status"], "partial")

        royal_aya = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {
                "amount": "1500.00",
                "method": "aya_pay",
                "reference_number": "ROYAL-AYA-1",
                "note": "Manual Royal AYA Pay charge",
            },
            format="json",
        )
        self.assertEqual(royal_aya.status_code, 201)
        self.assertEqual(royal_aya.data["data"]["method"], "aya_pay")
        self.assertEqual(royal_aya.data["data"]["provider"], "royal")

        paid = self.client.get(f"/api/v1/deliveries/{delivery_id}/")
        self.assertEqual(paid.data["data"]["payment_status"], "paid")
        self.assertEqual(paid.data["data"]["remaining_charge"], "0.00")
        self.assertEqual(len(paid.data["data"]["payments"]), 2)

        history = self.client.get(f"/api/v1/deliveries/{delivery_id}/payments/")
        self.assertEqual(history.status_code, 200)
        self.assertEqual(len(history.data["data"]), 2)

        listed = self.client.get("/api/v1/delivery-payments/", {"delivery": delivery_id})
        self.assertEqual(listed.status_code, 200)
        self.assertEqual(listed.data["meta"]["count"], 2)

        payment_id = royal_aya.data["data"]["id"]
        retrieved = self.client.get(f"/api/v1/delivery-payments/{payment_id}/")
        self.assertEqual(retrieved.status_code, 200)
        self.assertEqual(retrieved.data["data"]["reference_number"], "ROYAL-AYA-1")

    def test_provider_overpay_is_rejected(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        response = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "2500.01", "method": "aya_pay"},
            format="json",
        )
        self.assertEqual(response.status_code, 409)
        self.assertFalse(response.data["success"])
        self.assertEqual(DeliveryPayment.objects.filter(delivery_id=delivery_id).count(), 0)

    def test_second_provider_payment_cannot_exceed_remaining_charge(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        first = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "2000.00", "method": "kpay"},
            format="json",
        )
        self.assertEqual(first.status_code, 201)
        over = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "600.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(over.status_code, 409)

    def test_cancelled_delivery_rejects_provider_payment(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        cancelled = self.client.post(f"/api/v1/deliveries/{delivery_id}/cancel/")
        self.assertEqual(cancelled.status_code, 200)
        response = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "1000.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(response.status_code, 409)

    def test_charge_cannot_drop_below_recorded_payments(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        paid = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "2000.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(paid.status_code, 201)
        updated = self.client.patch(
            f"/api/v1/deliveries/{delivery_id}/",
            {"provider_charge": "1500.00"},
            format="json",
        )
        self.assertEqual(updated.status_code, 409)

    def test_delivery_staff_can_read_but_cannot_assign_or_pay(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        payment = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "500.00", "method": "cash"},
            format="json",
        )
        payment_id = payment.data["data"]["id"]

        self._auth("delivery_user")
        listed = self.client.get("/api/v1/deliveries/")
        self.assertEqual(listed.status_code, 200)
        detail = self.client.get(f"/api/v1/deliveries/{delivery_id}/")
        self.assertEqual(detail.status_code, 200)
        history = self.client.get("/api/v1/delivery-payments/")
        self.assertEqual(history.status_code, 200)
        retrieved = self.client.get(f"/api/v1/delivery-payments/{payment_id}/")
        self.assertEqual(retrieved.status_code, 200)

        self._auth("staff_user")
        second_order = self._create_order()
        self._auth("delivery_user")
        blocked_assign = self._assign_delivery(second_order)
        self.assertEqual(blocked_assign.status_code, 403)
        blocked_pay = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "100.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(blocked_pay.status_code, 403)

    def test_amount_must_be_greater_than_zero(self):
        order = self._create_order()
        created = self._assign_delivery(order)
        delivery_id = created.data["data"]["id"]
        response = self.client.post(
            f"/api/v1/deliveries/{delivery_id}/payments/",
            {"amount": "0.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("amount", response.data["errors"])

    def test_biker_assignment_keeps_rider_fields(self):
        order = self._create_order()
        response = self._assign_delivery(
            order,
            provider="biker",
            tracking_number="",
            rider_name="Mg Mg",
            rider_phone="09777777777",
            provider_charge="3000.00",
        )
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertEqual(data["provider"], "biker")
        self.assertEqual(data["rider_name"], "Mg Mg")
        self.assertEqual(data["provider_charge"], "3000.00")

    def test_missing_delivery_returns_404_envelope(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/deliveries/999999/")
        self.assertEqual(response.status_code, 404)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["data"], {})
        self.assertIn("message", response.data)
