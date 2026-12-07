import logging
from pathlib import Path

from django.conf import settings
from django.core.checks import Error, Warning, run_checks
from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIRequestFactory

from apps.common.exceptions import api_exception_handler
from apps.common.logging import RedactSecretsFilter, redact_secrets
from config.settings import INSECURE_SECRET_KEY, validate_deployment_settings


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
