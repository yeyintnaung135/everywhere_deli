from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.customers.models import Customer
from apps.products.models import Product
from apps.returns.models import Refund, ReturnRequest, ReturnStatus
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


class ReturnAPITests(TestCase):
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
        self.chips = Product.objects.create(
            name="Potato Chips",
            sku="PRD-003",
            price=Decimal("2500.00"),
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
                "items": [
                    {"product": self.product.id, "quantity": "2.00"},
                    {"product": self.chips.id, "quantity": "1.00"},
                ],
                "delivery_fee": "2000.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response.data["data"]

    def _advance_order(self, order_id, statuses=("confirmed", "processing", "shipping")):
        for status_name in statuses:
            response = self.client.post(
                f"/api/v1/orders/{order_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
        return response.data["data"]

    def _create_return(self, order, items=None, reason="Damaged bottle"):
        if items is None:
            items = [{"order_item": order["items"][0]["id"], "quantity": "1.00"}]
        return self.client.post(
            "/api/v1/returns/",
            {"order": order["id"], "reason": reason, "items": items},
            format="json",
        )

    def test_list_requires_authentication(self):
        response = self.client.get("/api/v1/returns/")
        self.assertEqual(response.status_code, 401)

    def test_create_return_for_shipping_order(self):
        order = self._create_order()
        self._advance_order(order["id"])
        response = self._create_return(order)
        self.assertEqual(response.status_code, 201)
        data = response.data["data"]
        self.assertEqual(data["order"], order["id"])
        self.assertEqual(data["status"], ReturnStatus.REQUESTED)
        self.assertEqual(data["reason"], "Damaged bottle")
        self.assertEqual(len(data["items"]), 1)
        self.assertEqual(data["items"][0]["quantity"], "1.00")
        self.assertEqual(ReturnRequest.objects.filter(order_id=order["id"]).count(), 1)

    def test_pending_order_cannot_receive_return(self):
        order = self._create_order()
        response = self._create_return(order)
        self.assertEqual(response.status_code, 409)

    def test_quantity_cannot_exceed_order_item(self):
        order = self._create_order()
        self._advance_order(order["id"])
        response = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "2.01"}],
        )
        self.assertEqual(response.status_code, 409)

    def test_duplicate_open_return_for_same_item_is_rejected(self):
        order = self._create_order()
        self._advance_order(order["id"])
        first = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "1.00"}],
        )
        self.assertEqual(first.status_code, 201)
        duplicate = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "1.00"}],
        )
        self.assertEqual(duplicate.status_code, 409)

    def test_remaining_quantity_after_refunded_return(self):
        order = self._create_order()
        self._advance_order(order["id"])
        first = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "1.00"}],
        )
        return_id = first.data["data"]["id"]
        for status_name in ("approved", "received"):
            moved = self.client.post(
                f"/api/v1/returns/{return_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(moved.status_code, 200)
        refunded = self.client.post(
            f"/api/v1/returns/{return_id}/refunds/",
            {"amount": "1500.00", "method": "cash", "reference_number": "RF-1"},
            format="json",
        )
        self.assertEqual(refunded.status_code, 201)

        second = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "1.00"}],
        )
        self.assertEqual(second.status_code, 201)

        over = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "1.00"}],
            reason="Too many",
        )
        self.assertEqual(over.status_code, 409)

    def test_status_workflow_and_reject(self):
        order = self._create_order()
        self._advance_order(order["id"])
        created = self._create_return(order)
        return_id = created.data["data"]["id"]

        skipped = self.client.post(
            f"/api/v1/returns/{return_id}/status/",
            {"status": "received"},
            format="json",
        )
        self.assertEqual(skipped.status_code, 409)

        approved = self.client.post(
            f"/api/v1/returns/{return_id}/status/",
            {"status": "approved"},
            format="json",
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.data["data"]["status"], "approved")

        other = self._create_return(
            order,
            items=[{"order_item": order["items"][1]["id"], "quantity": "1.00"}],
            reason="Wrong chips",
        )
        other_id = other.data["data"]["id"]
        rejected = self.client.post(f"/api/v1/returns/{other_id}/reject/")
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.data["data"]["status"], "rejected")

    def test_refund_records_and_marks_refunded(self):
        order = self._create_order()
        self._advance_order(order["id"], ("confirmed", "processing", "shipping", "completed"))
        created = self._create_return(
            order,
            items=[{"order_item": order["items"][0]["id"], "quantity": "2.00"}],
        )
        return_id = created.data["data"]["id"]
        for status_name in ("approved", "received"):
            response = self.client.post(
                f"/api/v1/returns/{return_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)

        too_early = self.client.post(
            f"/api/v1/returns/{return_id}/refunds/",
            {"amount": "3000.01", "method": "kpay"},
            format="json",
        )
        self.assertEqual(too_early.status_code, 409)

        refund = self.client.post(
            f"/api/v1/returns/{return_id}/refunds/",
            {
                "amount": "3000.00",
                "method": "aya_pay",
                "reference_number": "AYA-RF-9",
                "note": "Full refund",
            },
            format="json",
        )
        self.assertEqual(refund.status_code, 201)
        self.assertEqual(refund.data["data"]["method"], "aya_pay")
        self.assertEqual(refund.data["data"]["amount"], "3000.00")

        detail = self.client.get(f"/api/v1/returns/{return_id}/")
        self.assertEqual(detail.data["data"]["status"], "refunded")
        self.assertEqual(len(detail.data["data"]["refunds"]), 1)
        self.assertEqual(Refund.objects.filter(return_request_id=return_id).count(), 1)

        nested = self.client.get(f"/api/v1/returns/{return_id}/refunds/")
        self.assertEqual(nested.status_code, 200)
        self.assertEqual(nested.data["meta"]["count"], 1)

        history = self.client.get("/api/v1/refunds/", {"return_request": return_id})
        self.assertEqual(history.status_code, 200)
        self.assertEqual(history.data["meta"]["count"], 1)

        refund_id = refund.data["data"]["id"]
        retrieved = self.client.get(f"/api/v1/refunds/{refund_id}/")
        self.assertEqual(retrieved.status_code, 200)
        self.assertEqual(retrieved.data["data"]["reference_number"], "AYA-RF-9")

    def test_cannot_mark_refunded_via_status_endpoint(self):
        order = self._create_order()
        self._advance_order(order["id"])
        created = self._create_return(order)
        return_id = created.data["data"]["id"]
        for status_name in ("approved", "received"):
            response = self.client.post(
                f"/api/v1/returns/{return_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
        response = self.client.post(
            f"/api/v1/returns/{return_id}/status/",
            {"status": "refunded"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    def test_search_filter_and_pagination(self):
        order = self._create_order()
        self._advance_order(order["id"])
        created = self._create_return(order, reason="Leaky seal")
        self.assertEqual(created.status_code, 201)

        search = self.client.get("/api/v1/returns/", {"search": "Leaky"})
        self.assertEqual(search.status_code, 200)
        reasons = [item["reason"] for item in search.data["data"]]
        self.assertIn("Leaky seal", reasons)

        filtered = self.client.get("/api/v1/returns/", {"status": "requested"})
        self.assertTrue(all(item["status"] == "requested" for item in filtered.data["data"]))

        paged = self.client.get("/api/v1/returns/", {"page_size": 1})
        self.assertEqual(len(paged.data["data"]), 1)
        self.assertEqual(paged.data["meta"]["page_size"], 1)

    def test_update_allowed_only_while_requested(self):
        order = self._create_order()
        self._advance_order(order["id"])
        created = self._create_return(order)
        return_id = created.data["data"]["id"]

        updated = self.client.patch(
            f"/api/v1/returns/{return_id}/",
            {
                "reason": "Changed mind",
                "items": [{"order_item": order["items"][1]["id"], "quantity": "1.00"}],
            },
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["data"]["reason"], "Changed mind")
        self.assertEqual(updated.data["data"]["items"][0]["order_item"], order["items"][1]["id"])

        approved = self.client.post(
            f"/api/v1/returns/{return_id}/status/",
            {"status": "approved"},
            format="json",
        )
        self.assertEqual(approved.status_code, 200)
        blocked = self.client.patch(
            f"/api/v1/returns/{return_id}/",
            {"reason": "Too late"},
            format="json",
        )
        self.assertEqual(blocked.status_code, 409)

    def test_delivery_staff_can_read_but_cannot_manage(self):
        order = self._create_order()
        self._advance_order(order["id"])
        created = self._create_return(order)
        return_id = created.data["data"]["id"]

        self._auth("delivery_user")
        listed = self.client.get("/api/v1/returns/")
        self.assertEqual(listed.status_code, 200)
        detail = self.client.get(f"/api/v1/returns/{return_id}/")
        self.assertEqual(detail.status_code, 200)

        self._auth("staff_user")
        second_order = self._create_order()
        self._advance_order(second_order["id"])
        self._auth("delivery_user")
        blocked = self._create_return(second_order)
        self.assertEqual(blocked.status_code, 403)

    def test_amount_must_be_greater_than_zero(self):
        order = self._create_order()
        self._advance_order(order["id"])
        created = self._create_return(order)
        return_id = created.data["data"]["id"]
        for status_name in ("approved", "received"):
            response = self.client.post(
                f"/api/v1/returns/{return_id}/status/",
                {"status": status_name},
                format="json",
            )
            self.assertEqual(response.status_code, 200)
        response = self.client.post(
            f"/api/v1/returns/{return_id}/refunds/",
            {"amount": "0.00", "method": "cash"},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("amount", response.data["errors"])

    def test_missing_return_and_refund_return_404_envelope(self):
        self._auth("staff_user")
        missing_return = self.client.get("/api/v1/returns/999999/")
        self.assertEqual(missing_return.status_code, 404)
        self.assertFalse(missing_return.data["success"])
        self.assertEqual(missing_return.data["data"], {})

        missing_refund = self.client.get("/api/v1/refunds/999999/")
        self.assertEqual(missing_refund.status_code, 404)
        self.assertFalse(missing_refund.data["success"])
        self.assertIn("message", missing_refund.data)
