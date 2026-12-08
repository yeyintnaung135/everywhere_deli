from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient, APIRequestFactory, force_authenticate
from rest_framework.views import APIView

from apps.common.models import Role
from apps.common.permissions import (
    IsAdminRole,
    IsDeliveryStaffRole,
    IsManagerRole,
    IsStaffOrAdmin,
    IsStaffRole,
)
from apps.common.services import assign_role, ensure_default_roles

User = get_user_model()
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


class ManagerProbeView(APIView):
    permission_classes = [IsManagerRole]

    def get(self, request):
        from apps.common.responses import success_response

        return success_response({"ok": True})


class StaffProbeView(APIView):
    permission_classes = [IsStaffRole]

    def get(self, request):
        from apps.common.responses import success_response

        return success_response({"ok": True})


class DeliveryProbeView(APIView):
    permission_classes = [IsDeliveryStaffRole]

    def get(self, request):
        from apps.common.responses import success_response

        return success_response({"ok": True})


def make_user(username, role_name, **kwargs):
    ensure_default_roles()
    role = Role.objects.get(name=role_name)
    defaults = {
        "email": f"{username}@example.com",
        "password": PASSWORD,
        "role": role,
    }
    defaults.update(kwargs)
    if role_name == Role.ADMIN:
        return User.objects.create_superuser(username=username, **defaults)
    return User.objects.create_user(username=username, **defaults)


class AuthAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = make_user("admin_user", Role.ADMIN)
        self.manager = make_user("manager_user", Role.MANAGER)
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)

    def _login(self, username, password=PASSWORD):
        return self.client.post(
            "/api/v1/auth/login/",
            {"username": username, "password": password},
            format="json",
        )

    def _auth(self, username):
        login = self._login(username)
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}"
        )
        return login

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

    def test_delivery_staff_login_succeeds(self):
        response = self._login("delivery_user")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])

    def test_login_rejects_invalid_credentials(self):
        response = self._login("admin_user", password="wrong-password")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])
        self.assertIn("errors", response.data)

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
        self._auth("admin_user")
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["role"], "admin")

    def test_me_returns_manager_role(self):
        self._auth("manager_user")
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["role"], "manager")

    def test_me_returns_staff_role(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["data"]["role"], "staff")

    def test_me_requires_authentication(self):
        response = self.client.get("/api/v1/auth/me/")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])

    def test_inactive_user_cannot_login(self):
        self.staff.is_active = False
        self.staff.save(update_fields=["is_active"])
        response = self._login("staff_user")
        self.assertEqual(response.status_code, 401)
        self.assertFalse(response.data["success"])

    def test_role_permissions(self):
        factory = APIRequestFactory()

        admin_request = factory.get("/role-check/")
        force_authenticate(admin_request, user=self.admin)
        self.assertEqual(AdminProbeView.as_view()(admin_request).status_code, 200)
        self.assertEqual(ManagerProbeView.as_view()(admin_request).status_code, 200)
        self.assertEqual(StaffProbeView.as_view()(admin_request).status_code, 403)
        self.assertEqual(RoleProbeView.as_view()(admin_request).status_code, 200)

        manager_request = factory.get("/role-check/")
        force_authenticate(manager_request, user=self.manager)
        self.assertEqual(ManagerProbeView.as_view()(manager_request).status_code, 200)
        self.assertEqual(AdminProbeView.as_view()(manager_request).status_code, 403)
        self.assertEqual(RoleProbeView.as_view()(manager_request).status_code, 200)

        staff_request = factory.get("/role-check/")
        force_authenticate(staff_request, user=self.staff)
        self.assertEqual(StaffProbeView.as_view()(staff_request).status_code, 200)
        self.assertEqual(AdminProbeView.as_view()(staff_request).status_code, 403)
        self.assertEqual(RoleProbeView.as_view()(staff_request).status_code, 200)

        delivery_request = factory.get("/role-check/")
        force_authenticate(delivery_request, user=self.delivery)
        self.assertEqual(DeliveryProbeView.as_view()(delivery_request).status_code, 200)
        self.assertEqual(StaffProbeView.as_view()(delivery_request).status_code, 403)
        self.assertEqual(RoleProbeView.as_view()(delivery_request).status_code, 200)

        anonymous_request = factory.get("/role-check/")
        self.assertEqual(RoleProbeView.as_view()(anonymous_request).status_code, 401)


class UserRoleAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = make_user("admin_user", Role.ADMIN)
        self.manager = make_user("manager_user", Role.MANAGER)
        self.staff = make_user("staff_user", Role.STAFF)
        self.delivery = make_user("delivery_user", Role.DELIVERY_STAFF)

    def _auth(self, username):
        login = self.client.post(
            "/api/v1/auth/login/",
            {"username": username, "password": PASSWORD},
            format="json",
        )
        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {login.data['data']['access']}"
        )

    def test_roles_are_seeded(self):
        names = set(Role.objects.values_list("name", flat=True))
        self.assertTrue({"admin", "manager", "staff", "delivery_staff"}.issubset(names))

    def test_admin_can_create_manager(self):
        self._auth("admin_user")
        response = self.client.post(
            "/api/v1/users/",
            {
                "username": "new_manager",
                "password": PASSWORD,
                "role": "manager",
                "email": "new_manager@example.com",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["data"]["role"], "manager")
        created = User.objects.get(username="new_manager")
        self.assertEqual(created.role.name, "manager")

    def test_admin_can_create_staff_and_delivery_staff(self):
        self._auth("admin_user")
        staff_response = self.client.post(
            "/api/v1/users/",
            {"username": "new_staff", "password": PASSWORD, "role": "staff"},
            format="json",
        )
        delivery_response = self.client.post(
            "/api/v1/users/",
            {
                "username": "new_delivery",
                "password": PASSWORD,
                "role": "delivery_staff",
            },
            format="json",
        )
        self.assertEqual(staff_response.status_code, 201)
        self.assertEqual(delivery_response.status_code, 201)

    def test_manager_can_create_staff(self):
        self._auth("manager_user")
        response = self.client.post(
            "/api/v1/users/",
            {"username": "managed_staff", "password": PASSWORD, "role": "staff"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["data"]["role"], "staff")

    def test_manager_cannot_create_manager(self):
        self._auth("manager_user")
        response = self.client.post(
            "/api/v1/users/",
            {"username": "other_manager", "password": PASSWORD, "role": "manager"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(username="other_manager").exists())

    def test_staff_cannot_create_users(self):
        self._auth("staff_user")
        response = self.client.post(
            "/api/v1/users/",
            {"username": "blocked_staff", "password": PASSWORD, "role": "staff"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_delivery_staff_cannot_create_users(self):
        self._auth("delivery_user")
        response = self.client.post(
            "/api/v1/users/",
            {
                "username": "blocked_delivery",
                "password": PASSWORD,
                "role": "delivery_staff",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_admin_can_create_admin(self):
        self._auth("admin_user")
        response = self.client.post(
            "/api/v1/users/",
            {"username": "another_admin", "password": PASSWORD, "role": "admin"},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["data"]["role"], "admin")
        created = User.objects.get(username="another_admin")
        self.assertEqual(created.role.name, "admin")
        self.assertTrue(created.is_superuser)

    def test_manager_cannot_create_admin(self):
        self._auth("manager_user")
        response = self.client.post(
            "/api/v1/users/",
            {"username": "blocked_admin", "password": PASSWORD, "role": "admin"},
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        self.assertFalse(User.objects.filter(username="blocked_admin").exists())

    def test_list_roles(self):
        self._auth("staff_user")
        response = self.client.get("/api/v1/roles/")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["success"])
        names = {item["name"] for item in response.data["data"]}
        self.assertEqual(names, {"admin", "manager", "staff", "delivery_staff"})

    def test_admin_lists_all_users_manager_lists_staff_only(self):
        self._auth("admin_user")
        admin_list = self.client.get("/api/v1/users/")
        self.assertEqual(admin_list.status_code, 200)
        admin_names = {item["username"] for item in admin_list.data["data"]}
        self.assertTrue(
            {"admin_user", "manager_user", "staff_user", "delivery_user"}.issubset(
                admin_names
            )
        )

        self._auth("manager_user")
        manager_list = self.client.get("/api/v1/users/")
        self.assertEqual(manager_list.status_code, 200)
        manager_names = {item["username"] for item in manager_list.data["data"]}
        self.assertTrue({"staff_user", "delivery_user"}.issubset(manager_names))
        self.assertNotIn("admin_user", manager_names)
        self.assertNotIn("manager_user", manager_names)

        self._auth("staff_user")
        staff_list = self.client.get("/api/v1/users/")
        self.assertEqual(staff_list.status_code, 200)
        self.assertEqual(staff_list.data["data"], [])
