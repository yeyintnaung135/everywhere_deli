from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from rest_framework.views import APIView

from apps.common.permissions import IsAdminRole, IsStaffOrAdmin, IsStaffRole
from rest_framework.test import APIClient


PASSWORD = "StrongPass123!"


class RoleProbeView(APIView):
    permission_classes = [IsStaffOrAdmin]

    def get(self, request):
        from apps.common.responses import success_response

        return success_response({"ok": True})


class AdminProbeView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        from apps.common.responses import success_response

        return success_response({"ok": True})


class StaffProbeView(APIView):
    permission_classes = [IsStaffRole]

    def get(self, request):
        from apps.common.responses import success_response

        return success_response({"ok": True})


class AuthAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_superuser(
            username="admin_user",
            email="admin@example.com",
            password=PASSWORD,
        )
        self.staff = User.objects.create_user(
            username="staff_user",
            email="staff@example.com",
            password=PASSWORD,
            is_staff=True,
        )
        self.customer_user = User.objects.create_user(
            username="plain_user",
            email="plain@example.com",
            password=PASSWORD,
        )

    def _login(self, username, password=PASSWORD):
        return self.client.post(
            "/api/v1/auth/login/",
            {"username": username, "password": password},
            format="json",
        )

    def test_admin_login_returns_token_envelope(self):
        response = self._login("admin_user")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])
        self.assertIn("access", response.data["data"])
        self.assertIn("refresh", response.data["data"])
        self.assertNotIn("password", str(response.data))

    def test_staff_login_succeeds(self):
        response = self._login("staff_user")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])

    def test_login_rejects_invalid_credentials(self):
        response = self._login("admin_user", password="wrong-password")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])
        self.assertIn("errors", response.data)

    def test_login_rejects_non_staff_user(self):
        response = self._login("plain_user")
        self.assertEqual(response.status_code, 403)
        self.assertFalse(response.data["success"])

    def test_refresh_rotates_tokens_and_blacklists_old_refresh(self):
        login = self._login("staff_user")
        old_refresh = login.data["data"]["refresh"]

        refresh_response = self.client.post(
            "/api/v1/auth/refresh/",
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(refresh_response.status_code, 200)
        self.assertTrue(refresh_response.data["success"])
        new_refresh = refresh_response.data["data"]["refresh"]
        self.assertNotEqual(old_refresh, new_refresh)
        self.assertIn("access", refresh_response.data["data"])

        reused = self.client.post(
            "/api/v1/auth/refresh/",
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(reused.status_code, 401)
        self.assertFalse(reused.data["success"])

    def test_logout_blacklists_refresh_token(self):
        login = self._login("admin_user")
        access = login.data["data"]["access"]
        refresh = login.data["data"]["refresh"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        logout = self.client.post(
            "/api/v1/auth/logout/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(logout.status_code, 200)
        self.assertTrue(logout.data["success"])

        reused = self.client.post(
            "/api/v1/auth/refresh/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(reused.status_code, 401)

    def test_logout_requires_authentication(self):
        login = self._login("staff_user")
        refresh = login.data["data"]["refresh"]
        self.client.credentials()
        response = self.client.post(
            "/api/v1/auth/logout/",
            {"refresh": refresh},
            format="json",
        )
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])

    def test_me_returns_admin_role(self):
        login = self._login("admin_user")
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}"
        )
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["role"], "admin")
        self.assertTrue(response.data["data"]["is_superuser"])

    def test_me_returns_staff_role(self):
        login = self._login("staff_user")
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}"
        )
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["role"], "staff")
        self.assertFalse(response.data["data"]["is_superuser"])

    def test_me_requires_authentication(self):
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])

    def test_role_permissions(self):
        factory = APIRequestFactory()

        admin_request = factory.get("/role-check/")
        force_authenticate(admin_request, user=self.admin)
        self.assertEqual(AdminProbeView.as_view()(admin_request).status_code, 200)
        self.assertEqual(StaffProbeView.as_view()(admin_request).status_code, 403)
        self.assertEqual(RoleProbeView.as_view()(admin_request).status_code, 200)

        staff_request = factory.get("/role-check/")
        force_authenticate(staff_request, user=self.staff)
        self.assertEqual(StaffProbeView.as_view()(staff_request).status_code, 200)
        self.assertEqual(AdminProbeView.as_view()(staff_request).status_code, 403)
        self.assertEqual(RoleProbeView.as_view()(staff_request).status_code, 200)

        plain_request = factory.get("/role-check/")
        force_authenticate(plain_request, user=self.customer_user)
        self.assertEqual(RoleProbeView.as_view()(plain_request).status_code, 403)

        anonymous_request = factory.get("/role-check/")
        self.assertEqual(RoleProbeView.as_view()(anonymous_request).status_code, 401)
