import logging
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.checks import Error, Warning, run_checks
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient, APIRequestFactory

from apps.common.exceptions import api_exception_handler
from apps.common.logging import RedactSecretsFilter, redact_secrets
from apps.common.models import Role
from apps.common.services import ensure_default_roles
from apps.common.validators import clean_phone, clean_plain_text, clean_search, get_search_param
from apps.customers.serializers import CustomerWriteSerializer
from apps.orders.validators import parse_order_status
from config.settings import INSECURE_SECRET_KEY, validate_deployment_settings

User = get_user_model()
PASSWORD = "StrongPass123!"


class DeploymentSettingsTests(SimpleTestCase):
    def test_production_rejects_insecure_secret_key(self):
        with self.assertRaises(ImproperlyConfigured):
            validate_deployment_settings(
                debug=False,
                secret_key=INSECURE_SECRET_KEY,
                allowed_hosts_env="example.com",
            )

    def test_production_rejects_missing_allowed_hosts(self):
        with self.assertRaises(ImproperlyConfigured):
            validate_deployment_settings(
                debug=False,
                secret_key="production-secret-key-value",
                allowed_hosts_env=None,
            )

    def test_debug_allows_local_defaults(self):
        validate_deployment_settings(
            debug=True,
            secret_key=INSECURE_SECRET_KEY,
            allowed_hosts_env=None,
        )


class ExceptionPrivacyTests(SimpleTestCase):
    def test_unhandled_exception_hides_internal_details(self):
        factory = APIRequestFactory()
        request = factory.get("/api/v1/customers/")
        with self.assertLogs("apps.common", level="ERROR"):
            response = api_exception_handler(
                RuntimeError("secret DB password=hunter2 stacktrace"),
                {"request": request},
            )

        self.assertEqual(response.status_code, 500)
        self.assertFalse(response.data["success"])
        self.assertEqual(response.data["message"], "An unexpected error occurred.")
        self.assertEqual(response.data["errors"], {})
        payload = str(response.data)
        self.assertNotIn("hunter2", payload)
        self.assertNotIn("RuntimeError", payload)
        self.assertNotIn("password=", payload)


class LoggingRedactionTests(SimpleTestCase):
    def test_redact_secrets_masks_tokens_and_passwords(self):
        message = (
            "Authorization: Bearer abc.def.ghi password=SuperSecret "
            "access=tok123 refresh=ref456 DJANGO_SECRET_KEY=plain-secret"
        )
        redacted = redact_secrets(message)
        self.assertIn("[REDACTED]", redacted)
        self.assertNotIn("abc.def.ghi", redacted)
        self.assertNotIn("SuperSecret", redacted)
        self.assertNotIn("tok123", redacted)
        self.assertNotIn("ref456", redacted)
        self.assertNotIn("plain-secret", redacted)

    def test_logging_filter_rewrites_record_message(self):
        record = logging.LogRecord(
            name="apps.common",
            level=logging.ERROR,
            pathname=__file__,
            lineno=1,
            msg="Authorization: Bearer leaked-token",
            args=(),
            exc_info=None,
        )
        self.assertTrue(RedactSecretsFilter().filter(record))
        self.assertNotIn("leaked-token", record.getMessage())
        self.assertIn("[REDACTED]", record.getMessage())


class EnvAndCheckTests(TestCase):
    def test_env_is_gitignored(self):
        gitignore = Path(settings.BASE_DIR).parent / ".gitignore"
        content = gitignore.read_text(encoding="utf-8")
        self.assertRegex(content, r"(?m)^\.env$|^\.env\.\*$")

    def test_env_example_documents_security_settings(self):
        env_example = Path(settings.BASE_DIR).parent / ".env.example"
        content = env_example.read_text(encoding="utf-8")
        for key in (
            "DJANGO_SECRET_KEY",
            "DJANGO_DEBUG",
            "ALLOWED_HOSTS",
            "CORS_ALLOWED_ORIGINS",
            "JWT_SIGNING_KEY",
        ):
            self.assertIn(key, content)

    def test_secret_settings_come_from_environment_helpers(self):
        self.assertTrue(hasattr(settings, "SECRET_KEY"))
        self.assertTrue(hasattr(settings, "DEBUG"))
        self.assertTrue(hasattr(settings, "ALLOWED_HOSTS"))
        self.assertTrue(hasattr(settings, "CORS_ALLOWED_ORIGINS"))
        self.assertIn("corsheaders.middleware.CorsMiddleware", settings.MIDDLEWARE)
        self.assertEqual(
            settings.REST_FRAMEWORK["EXCEPTION_HANDLER"],
            "apps.common.exceptions.api_exception_handler",
        )

    def test_json_renderer_always_enabled_and_browsable_disabled_in_tests(self):
        renderers = settings.REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"]
        self.assertIn("rest_framework.renderers.JSONRenderer", renderers)
        # Tests run with RUNNING_TESTS=True, so the browsable API stays off.
        self.assertNotIn("rest_framework.renderers.BrowsableAPIRenderer", renderers)

    def test_deployment_checks_warn_on_insecure_secret_in_debug(self):
        with override_settings(SECRET_KEY=INSECURE_SECRET_KEY, DEBUG=True):
            messages = run_checks(tags=None)
        warning_ids = {message.id for message in messages if isinstance(message, Warning)}
        self.assertIn("common.W001", warning_ids)

    def test_deployment_checks_error_on_insecure_secret_in_production(self):
        with override_settings(SECRET_KEY=INSECURE_SECRET_KEY, DEBUG=False, ALLOWED_HOSTS=["example.com"]):
            messages = run_checks(tags=None)
        error_ids = {message.id for message in messages if isinstance(message, Error)}
        self.assertIn("common.E001", error_ids)


class SecurityHeaderAndParserTests(SimpleTestCase):
    def test_content_type_nosniff_always_enabled(self):
        self.assertTrue(settings.SECURE_CONTENT_TYPE_NOSNIFF)

    def test_default_parser_classes_are_json_only(self):
        parsers = settings.REST_FRAMEWORK["DEFAULT_PARSER_CLASSES"]
        self.assertEqual(parsers, ("rest_framework.parsers.JSONParser",))


class InputValidationUnitTests(SimpleTestCase):
    def test_clean_plain_text_strips_script_tags(self):
        cleaned = clean_plain_text(
            "<script>alert(1)</script>",
            max_length=2000,
            required=False,
            allow_newlines=True,
        )
        self.assertEqual(cleaned, "alert(1)")
        self.assertNotIn("<script>", cleaned)

    def test_clean_plain_text_rejects_residual_markup(self):
        with self.assertRaises(ValidationError):
            clean_plain_text("broken<script", max_length=2000)

    def test_clean_plain_text_rejects_overlong_note(self):
        with self.assertRaises(ValidationError):
            clean_plain_text("x" * 2001, max_length=2000, allow_newlines=True)

    def test_clean_phone_rejects_letters_and_javascript(self):
        with self.assertRaises(ValidationError):
            clean_phone("call-me-now")
        with self.assertRaises(ValidationError):
            clean_phone("javascript:alert(1)")

    def test_clean_search_rejects_overlong_query(self):
        with self.assertRaises(ValidationError):
            clean_search("a" * 101, max_length=100)

    def test_get_search_param_accepts_sql_like_payload(self):
        # Values are later parameterized by the ORM; search only caps length.
        self.assertEqual(get_search_param({"search": "' OR 1=1--"}), "' OR 1=1--")

    def test_parse_order_status_allowlists_and_rejects_injection(self):
        self.assertIsNone(parse_order_status(None))
        self.assertIsNone(parse_order_status(""))
        self.assertEqual(parse_order_status("Pending"), "pending")
        self.assertEqual(parse_order_status("cancelled"), "cancelled")

        for payload in (
            "' OR 1=1--",
            "pending; DROP TABLE orders;--",
            "1=1",
            "../etc/passwd",
            "pending script",
        ):
            with self.assertRaises(ValidationError):
                parse_order_status(payload)

    def test_customer_write_validators_strip_or_reject_xss_and_bad_phone(self):
        serializer = CustomerWriteSerializer()
        self.assertEqual(
            serializer.validate_name("<script>alert(1)</script>Safe"),
            "alert(1)Safe",
        )
        self.assertEqual(
            serializer.validate_note("note <script>x</script>"),
            "note x",
        )
        with self.assertRaises(ValidationError):
            serializer.validate_phone("javascript:alert(1)")
        with self.assertRaises(ValidationError):
            serializer.validate_note("n" * 2001)


def _make_user(username, role_name):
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


class InputValidationAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff = _make_user("sec_staff", Role.STAFF)
        login = self.client.post(
            "/api/v1/auth/login/",
            {"username": "sec_staff", "password": PASSWORD},
            format="json",
        )
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}"
        )

    def test_sql_injection_search_returns_normal_results(self):
        response = self.client.get(
            "/api/v1/customers/",
            {"search": "' OR 1=1--"},
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])
        self.assertIsInstance(response.data["data"], list)

    def test_xss_payload_in_customer_fields_is_stripped(self):
        response = self.client.post(
            "/api/v1/customers/",
            {
                "name": "<script>alert(1)</script>Safe Name",
                "phone": "09123456789",
                "note": "Hello <script>alert(1)</script> world",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        payload = str(response.data)
        self.assertNotIn("<script>", payload)
        self.assertNotIn("</script>", payload)
        self.assertEqual(response.data["data"]["name"], "alert(1)Safe Name")
        self.assertEqual(response.data["data"]["note"], "Hello alert(1) world")

    def test_overlong_search_is_rejected(self):
        response = self.client.get(
            "/api/v1/customers/",
            {"search": "x" * 101},
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.data["success"])

    def test_overlong_note_is_rejected(self):
        response = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Long Note Customer",
                "phone": "09998887777",
                "note": "n" * 2001,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.data["success"])

    def test_phone_with_letters_is_rejected(self):
        response = self.client.post(
            "/api/v1/customers/",
            {
                "name": "Bad Phone",
                "phone": "javascript:alert(1)",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(response.data["success"])
