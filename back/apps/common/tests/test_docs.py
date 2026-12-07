import json

from django.test import TestCase
from rest_framework.test import APIClient


class DocsAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def _schema(self):
        response = self.client.get(
            "/api/v1/schema/",
            HTTP_ACCEPT="application/json",
        )
        self.assertEqual(response.status_code, 200)
        content_type = response.get("Content-Type", "")
        if "json" in content_type:
            return json.loads(response.content)
        import yaml

        return yaml.safe_load(response.content)

    def test_schema_returns_openapi_3(self):
        schema = self._schema()
        self.assertTrue(str(schema.get("openapi", "")).startswith("3"))
        self.assertEqual(schema["info"]["title"], "EverywhereDeli API")
        self.assertIn("BearerAuth", schema.get("components", {}).get("securitySchemes", {}))
        bearer = schema["components"]["securitySchemes"]["BearerAuth"]
        self.assertEqual(bearer["type"], "http")
        self.assertEqual(bearer["scheme"], "bearer")

    def test_login_is_documented_as_public(self):
        schema = self._schema()
        login = schema["paths"]["/api/v1/auth/login/"]["post"]
        self.assertEqual(login.get("security"), [])
        self.assertIn("Authentication", login.get("tags", []))
        self.assertNotIn("BearerAuth", str(login.get("security")))

        refresh = schema["paths"]["/api/v1/auth/refresh/"]["post"]
        self.assertEqual(refresh.get("security"), [])

        me = schema["paths"]["/api/v1/auth/me/"]["get"]
        self.assertTrue(me.get("security"))
        self.assertIn({"BearerAuth": []}, me["security"])

        logout = schema["paths"]["/api/v1/auth/logout/"]["post"]
        self.assertTrue(logout.get("security"))

    def test_customer_and_product_endpoints_are_documented(self):
        schema = self._schema()
        customers = schema["paths"]["/api/v1/customers/"]["get"]
        products = schema["paths"]["/api/v1/products/"]["post"]
        self.assertIn("Customers", customers.get("tags", []))
        self.assertIn("Products", products.get("tags", []))
        self.assertTrue(customers.get("security"))
        self.assertIn({"BearerAuth": []}, customers["security"])
        param_names = {item["name"] for item in customers.get("parameters", [])}
        self.assertTrue({"search", "is_active", "page", "page_size"}.issubset(param_names))
        for code in ("400", "401", "403", "404", "409", "500"):
            self.assertIn(code, customers["responses"])
            self.assertIn(code, products["responses"])

    def test_order_and_payment_endpoints_are_documented(self):
        schema = self._schema()
        orders = schema["paths"]["/api/v1/orders/"]["get"]
        create_order = schema["paths"]["/api/v1/orders/"]["post"]
        payments = schema["paths"]["/api/v1/orders/{order_id}/payments/"]["post"]
        payment_list = schema["paths"]["/api/v1/payments/"]["get"]
        self.assertIn("Orders", orders.get("tags", []))
        self.assertIn("Orders", create_order.get("tags", []))
        self.assertIn("Payments", payments.get("tags", []))
        self.assertIn("Payments", payment_list.get("tags", []))
        self.assertTrue(orders.get("security"))
        self.assertIn({"BearerAuth": []}, orders["security"])
        param_names = {item["name"] for item in orders.get("parameters", [])}
        self.assertTrue({"search", "status", "payment_status", "page", "page_size"}.issubset(param_names))
        for code in ("400", "401", "403", "404", "409", "500"):
            self.assertIn(code, orders["responses"])
            self.assertIn(code, create_order["responses"])
            self.assertIn(code, payments["responses"])
            self.assertIn(code, payment_list["responses"])
        self.assertIn("/api/v1/orders/{order_id}/cancel/", schema["paths"])
        self.assertIn("/api/v1/orders/{order_id}/status/", schema["paths"])

    def test_delivery_endpoints_are_documented(self):
        schema = self._schema()
        deliveries = schema["paths"]["/api/v1/deliveries/"]["get"]
        create_delivery = schema["paths"]["/api/v1/deliveries/"]["post"]
        payments = schema["paths"]["/api/v1/deliveries/{delivery_id}/payments/"]["post"]
        payment_list = schema["paths"]["/api/v1/delivery-payments/"]["get"]
        self.assertIn("Deliveries", deliveries.get("tags", []))
        self.assertIn("Deliveries", create_delivery.get("tags", []))
        self.assertIn("Deliveries", payments.get("tags", []))
        self.assertIn("Deliveries", payment_list.get("tags", []))
        self.assertTrue(deliveries.get("security"))
        self.assertIn({"BearerAuth": []}, deliveries["security"])
        param_names = {item["name"] for item in deliveries.get("parameters", [])}
        self.assertTrue({"search", "status", "provider", "payment_status", "page", "page_size"}.issubset(param_names))
        for code in ("400", "401", "403", "404", "409", "500"):
            self.assertIn(code, deliveries["responses"])
            self.assertIn(code, create_delivery["responses"])
            self.assertIn(code, payments["responses"])
            self.assertIn(code, payment_list["responses"])
        self.assertIn("/api/v1/deliveries/{delivery_id}/cancel/", schema["paths"])
        self.assertIn("/api/v1/deliveries/{delivery_id}/status/", schema["paths"])

    def test_auth_endpoints_document_error_responses(self):
        schema = self._schema()
        login = schema["paths"]["/api/v1/auth/login/"]["post"]
        for code in ("400", "401", "403", "404", "409", "500"):
            self.assertIn(code, login["responses"])

    def test_swagger_ui_loads(self):
        response = self.client.get("/api/v1/docs/")
        self.assertEqual(response.status_code, 200)
        content = response.content.decode("utf-8").lower()
        self.assertIn("swagger", content)

    def test_redoc_loads(self):
        response = self.client.get("/api/v1/redoc/")
        self.assertEqual(response.status_code, 200)
        content = response.content.decode("utf-8").lower()
        self.assertIn("redoc", content)
