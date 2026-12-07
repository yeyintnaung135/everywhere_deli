import json

from django.test import TestCase
from rest_framework.test import APIClient

REQUIRED_TAGS = {
    "Authentication",
    "Customers",
    "Products",
    "Orders",
    "Payments",
    "Deliveries",
    "Returns",
}

ERROR_CODES = ("400", "401", "403", "404", "409", "500")

WRITE_METHODS = {"post", "put", "patch"}
# Body-less POST actions that only transition state.
BODYLESS_POST_PATHS = {
    "/api/v1/orders/{order_id}/cancel/",
    "/api/v1/deliveries/{delivery_id}/cancel/",
    "/api/v1/returns/{return_id}/reject/",
}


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

    def _operations(self, schema):
        for path, methods in schema.get("paths", {}).items():
            for method, operation in methods.items():
                if method.startswith("x-") or not isinstance(operation, dict):
                    continue
                yield path, method, operation

    def _assert_error_responses(self, operation):
        for code in ERROR_CODES:
            self.assertIn(code, operation["responses"])

    def test_schema_returns_openapi_3(self):
        schema = self._schema()
        self.assertTrue(str(schema.get("openapi", "")).startswith("3"))
        self.assertEqual(schema["info"]["title"], "EverywhereDeli API")
        self.assertEqual(schema["info"]["version"], "v1")
        self.assertIn("BearerAuth", schema.get("components", {}).get("securitySchemes", {}))
        bearer = schema["components"]["securitySchemes"]["BearerAuth"]
        self.assertEqual(bearer["type"], "http")
        self.assertEqual(bearer["scheme"], "bearer")
        self.assertEqual(bearer.get("bearerFormat"), "JWT")

        error_envelope = schema["components"]["schemas"]["ErrorEnvelope"]
        self.assertTrue(
            {"success", "data", "errors", "message"}.issubset(
                error_envelope.get("properties", {}).keys()
            )
        )

    def test_required_tags_are_documented(self):
        schema = self._schema()
        tag_names = {tag["name"] for tag in schema.get("tags", [])}
        self.assertTrue(REQUIRED_TAGS.issubset(tag_names))

        used_tags = set()
        for _, _, operation in self._operations(schema):
            used_tags.update(operation.get("tags", []))
        self.assertTrue(REQUIRED_TAGS.issubset(used_tags))

    def test_login_is_documented_as_public(self):
        schema = self._schema()
        login = schema["paths"]["/api/v1/auth/login/"]["post"]
        self.assertEqual(login.get("security"), [])
        self.assertIn("Authentication", login.get("tags", []))
        self.assertNotIn("BearerAuth", str(login.get("security")))
        self.assertIn("requestBody", login)
        self.assertIn("200", login["responses"])
        login_request = schema["components"]["schemas"]["LoginRequest"]
        self.assertTrue(
            {"username", "password"}.issubset(login_request.get("properties", {}).keys())
        )

        refresh = schema["paths"]["/api/v1/auth/refresh/"]["post"]
        self.assertEqual(refresh.get("security"), [])
        self.assertIn("requestBody", refresh)
        self.assertIn("200", refresh["responses"])

        me = schema["paths"]["/api/v1/auth/me/"]["get"]
        self.assertTrue(me.get("security"))
        self.assertIn({"BearerAuth": []}, me["security"])
        self.assertIn("200", me["responses"])

        logout = schema["paths"]["/api/v1/auth/logout/"]["post"]
        self.assertTrue(logout.get("security"))
        self.assertIn("requestBody", logout)
        self.assertIn("200", logout["responses"])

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
        self.assertIn("200", customers["responses"])
        self.assertIn("201", products["responses"])
        self.assertIn("requestBody", products)
        for code in ERROR_CODES:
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
        self.assertTrue(
            {"search", "status", "payment_status", "page", "page_size"}.issubset(param_names)
        )
        self.assertIn("200", orders["responses"])
        self.assertIn("201", create_order["responses"])
        self.assertIn("requestBody", create_order)
        self.assertIn("requestBody", payments)
        for code in ERROR_CODES:
            self.assertIn(code, orders["responses"])
            self.assertIn(code, create_order["responses"])
            self.assertIn(code, payments["responses"])
            self.assertIn(code, payment_list["responses"])
        self.assertIn("/api/v1/orders/{order_id}/cancel/", schema["paths"])
        self.assertIn("/api/v1/orders/{order_id}/status/", schema["paths"])

        order_create = schema["components"]["schemas"]["OrderCreateRequest"]
        self.assertTrue(
            {"customer", "items"}.issubset(order_create.get("properties", {}).keys())
        )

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
        self.assertTrue(
            {"search", "status", "provider", "payment_status", "page", "page_size"}.issubset(
                param_names
            )
        )
        self.assertIn("200", deliveries["responses"])
        self.assertIn("201", create_delivery["responses"])
        self.assertIn("requestBody", create_delivery)
        self.assertIn("requestBody", payments)
        for code in ERROR_CODES:
            self.assertIn(code, deliveries["responses"])
            self.assertIn(code, create_delivery["responses"])
            self.assertIn(code, payments["responses"])
            self.assertIn(code, payment_list["responses"])
        self.assertIn("/api/v1/deliveries/{delivery_id}/cancel/", schema["paths"])
        self.assertIn("/api/v1/deliveries/{delivery_id}/status/", schema["paths"])

    def test_return_endpoints_are_documented(self):
        schema = self._schema()
        returns = schema["paths"]["/api/v1/returns/"]["get"]
        create_return = schema["paths"]["/api/v1/returns/"]["post"]
        refunds = schema["paths"]["/api/v1/returns/{return_id}/refunds/"]["post"]
        refund_list = schema["paths"]["/api/v1/refunds/"]["get"]
        self.assertIn("Returns", returns.get("tags", []))
        self.assertIn("Returns", create_return.get("tags", []))
        self.assertIn("Returns", refunds.get("tags", []))
        self.assertIn("Returns", refund_list.get("tags", []))
        self.assertTrue(returns.get("security"))
        self.assertIn({"BearerAuth": []}, returns["security"])
        param_names = {item["name"] for item in returns.get("parameters", [])}
        self.assertTrue({"search", "status", "order", "page", "page_size"}.issubset(param_names))
        self.assertIn("200", returns["responses"])
        self.assertIn("201", create_return["responses"])
        self.assertIn("requestBody", create_return)
        self.assertIn("requestBody", refunds)
        for code in ERROR_CODES:
            self.assertIn(code, returns["responses"])
            self.assertIn(code, create_return["responses"])
            self.assertIn(code, refunds["responses"])
            self.assertIn(code, refund_list["responses"])
        self.assertIn("/api/v1/returns/{return_id}/status/", schema["paths"])
        self.assertIn("/api/v1/returns/{return_id}/reject/", schema["paths"])

        return_create = schema["components"]["schemas"]["ReturnRequestCreateRequest"]
        self.assertTrue(
            {"order", "reason", "items"}.issubset(return_create.get("properties", {}).keys())
        )

    def test_users_endpoints_are_documented(self):
        schema = self._schema()
        roles = schema["paths"]["/api/v1/roles/"]["get"]
        users = schema["paths"]["/api/v1/users/"]["get"]
        create_user = schema["paths"]["/api/v1/users/"]["post"]
        self.assertIn("Users", roles.get("tags", []))
        self.assertIn("Users", users.get("tags", []))
        self.assertIn("Users", create_user.get("tags", []))
        self.assertIn({"BearerAuth": []}, roles["security"])
        self.assertIn({"BearerAuth": []}, users["security"])
        self.assertIn("200", roles["responses"])
        self.assertIn("200", users["responses"])
        self.assertIn("201", create_user["responses"])
        self.assertIn("requestBody", create_user)
        for code in ERROR_CODES:
            self.assertIn(code, roles["responses"])
            self.assertIn(code, users["responses"])
            self.assertIn(code, create_user["responses"])

    def test_all_operations_document_security_success_and_errors(self):
        schema = self._schema()
        public_auth = {
            ("/api/v1/auth/login/", "post"),
            ("/api/v1/auth/refresh/", "post"),
        }
        for path, method, operation in self._operations(schema):
            with self.subTest(path=path, method=method):
                tags = set(operation.get("tags", []))
                self.assertTrue(tags, "every operation must have a tag")
                self._assert_error_responses(operation)

                success_codes = {
                    code
                    for code in operation["responses"]
                    if code.startswith("2")
                }
                self.assertTrue(success_codes, "every operation must document a success response")

                if (path, method) in public_auth:
                    self.assertEqual(operation.get("security"), [])
                else:
                    self.assertIn({"BearerAuth": []}, operation.get("security", []))

                if method in WRITE_METHODS and path not in BODYLESS_POST_PATHS:
                    self.assertIn(
                        "requestBody",
                        operation,
                        f"{method.upper()} {path} must document a request body",
                    )

    def test_auth_endpoints_document_error_responses(self):
        schema = self._schema()
        login = schema["paths"]["/api/v1/auth/login/"]["post"]
        for code in ERROR_CODES:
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
