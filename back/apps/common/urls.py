from django.urls import path

from apps.common.views import (
    LoginView,
    LogoutView,
    MeView,
    RefreshView,
    RoleListView,
    UserListCreateView,
)

urlpatterns = [
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("roles/", RoleListView.as_view(), name="role-list"),
    path("users/", UserListCreateView.as_view(), name="user-list-create"),
]
