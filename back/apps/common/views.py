from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from apps.common.authentication import BearerChallengeAuthentication
from apps.common.pagination import StandardPagination
from apps.common.permissions import CanCreateUsers, IsStaffOrAdmin, user_role
from apps.common.responses import error_response, success_response
from apps.common.schema import ERROR_RESPONSES, LOGIN_EXAMPLES, REFRESH_EXAMPLES
from apps.common.selectors import list_roles, list_users_for_actor
from apps.common.serializers import (
    EmptySuccessSerializer,
    LoginSerializer,
    LoginSuccessSerializer,
    LogoutSerializer,
    MeSerializer,
    MeSuccessSerializer,
    RefreshSerializer,
    RoleListSuccessSerializer,
    RoleSerializer,
    UserCreateSerializer,
    UserListSuccessSerializer,
    UserSerializer,
    UserSuccessSerializer,
)
from apps.common.services import create_user_with_role


def _issue_token_pair(user):
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


@extend_schema_view(
    post=extend_schema(
        tags=["Authentication"],
        summary="Log in",
        description="Exchange Admin, Manager, Staff, or Delivery Staff credentials for a JWT access/refresh pair.",
        auth=[],
        request=LoginSerializer,
        responses={
            200: LoginSuccessSerializer,
            **ERROR_RESPONSES,
        },
        examples=LOGIN_EXAMPLES,
    )
)
class LoginView(APIView):
    authentication_classes = [BearerChallengeAuthentication]
    permission_classes = [AllowAny]
    serializer_class = LoginSerializer

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        if user_role(user) not in {"admin", "manager", "staff", "delivery_staff"}:
            return error_response(
                "Admin, manager, staff, or delivery staff access is required.",
                errors={"detail": ["Admin, manager, staff, or delivery staff access is required."]},
                status=status.HTTP_403_FORBIDDEN,
            )
        return success_response(_issue_token_pair(user))


@extend_schema_view(
    post=extend_schema(
        tags=["Authentication"],
        summary="Refresh tokens",
        description="Rotate a refresh token and return a new access/refresh pair.",
        auth=[],
        request=RefreshSerializer,
        responses={
            200: LoginSuccessSerializer,
            **ERROR_RESPONSES,
        },
        examples=REFRESH_EXAMPLES,
    )
)
class RefreshView(APIView):
    authentication_classes = [BearerChallengeAuthentication]
    permission_classes = [AllowAny]
    serializer_class = RefreshSerializer

    def post(self, request):
        serializer = RefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        refresh_serializer = TokenRefreshSerializer(data=serializer.validated_data)
        try:
            refresh_serializer.is_valid(raise_exception=True)
        except (InvalidToken, TokenError):
            return error_response(
                "Refresh token is invalid or expired.",
                errors={"refresh": ["Refresh token is invalid or expired."]},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        data = refresh_serializer.validated_data
        payload = {"access": data["access"]}
        if "refresh" in data:
            payload["refresh"] = data["refresh"]
        return success_response(payload)


@extend_schema_view(
    post=extend_schema(
        tags=["Authentication"],
        summary="Log out",
        description="Blacklist the provided refresh token. Requires a Bearer access token.",
        request=LogoutSerializer,
        responses={
            200: EmptySuccessSerializer,
            **ERROR_RESPONSES,
        },
    )
)
class LogoutView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = LogoutSerializer

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            token = RefreshToken(serializer.validated_data["refresh"])
            token_user_id = token.get("user_id")
            if str(token_user_id) != str(request.user.id):
                return error_response(
                    "Refresh token does not belong to the authenticated user.",
                    errors={"refresh": ["Refresh token does not belong to the authenticated user."]},
                    status=status.HTTP_403_FORBIDDEN,
                )
            token.blacklist()
        except (InvalidToken, TokenError):
            return error_response(
                "Refresh token is invalid or already blacklisted.",
                errors={"refresh": ["Refresh token is invalid or already blacklisted."]},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return success_response({})


@extend_schema_view(
    get=extend_schema(
        tags=["Authentication"],
        summary="Current user",
        description="Return the authenticated user and role from the roles table.",
        responses={
            200: MeSuccessSerializer,
            **ERROR_RESPONSES,
        },
    )
)
class MeView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = MeSerializer

    def get(self, request):
        return success_response(MeSerializer.from_user(request.user))


@extend_schema_view(
    get=extend_schema(
        tags=["Users"],
        summary="List roles",
        description="Return the Admin, Manager, Staff, and Delivery Staff roles.",
        responses={
            200: RoleListSuccessSerializer,
            **ERROR_RESPONSES,
        },
    )
)
class RoleListView(APIView):
    permission_classes = [IsStaffOrAdmin]
    serializer_class = RoleSerializer

    def get(self, request):
        roles = [
            {"id": role.id, "name": role.name, "description": role.description}
            for role in list_roles()
        ]
        return success_response(roles)


@extend_schema_view(
    get=extend_schema(
        tags=["Users"],
        summary="List users",
        description="Admins see every account. Managers see Staff and Delivery Staff accounts.",
        responses={
            200: UserListSuccessSerializer,
            **ERROR_RESPONSES,
        },
    ),
    post=extend_schema(
        tags=["Users"],
        summary="Create user",
        description=(
            "Admins can create Admin, Manager, Staff, and Delivery Staff. "
            "Managers can create Staff and Delivery Staff."
        ),
        request=UserCreateSerializer,
        responses={
            201: UserSuccessSerializer,
            **ERROR_RESPONSES,
        },
        examples=[],
    ),
)
class UserListCreateView(APIView):
    serializer_class = UserSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [CanCreateUsers()]
        return [IsStaffOrAdmin()]

    def get(self, request):
        queryset = list_users_for_actor(request.user)
        paginator = StandardPagination()
        page = paginator.paginate_queryset(queryset, request, view=self)
        data = [UserSerializer.from_user(user) for user in page]
        return paginator.get_paginated_response(data)

    def post(self, request):
        serializer = UserCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = create_user_with_role(actor=request.user, **{
            "username": serializer.validated_data["username"],
            "password": serializer.validated_data["password"],
            "role_name": serializer.validated_data["role"],
            "email": serializer.validated_data.get("email", ""),
            "first_name": serializer.validated_data.get("first_name", ""),
            "last_name": serializer.validated_data.get("last_name", ""),
        })
        return success_response(UserSerializer.from_user(user), status=status.HTTP_201_CREATED)
