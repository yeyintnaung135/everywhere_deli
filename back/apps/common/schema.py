from drf_spectacular.extensions import OpenApiAuthenticationExtension
from drf_spectacular.utils import OpenApiExample, OpenApiResponse

from apps.common.serializers import ErrorEnvelopeSerializer


class BearerJWTAuthenticationScheme(OpenApiAuthenticationExtension):
    target_class = "apps.common.authentication.BearerJWTAuthentication"
    name = "BearerAuth"
    priority = 1

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "JWT access token. Example header: Authorization: Bearer <access_token>",
        }


class BearerChallengeAuthenticationScheme(OpenApiAuthenticationExtension):
    target_class = "apps.common.authentication.BearerChallengeAuthentication"
    name = "BearerAuth"
    priority = 1

    def get_security_definition(self, auto_schema):
        return {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "JWT access token. Example header: Authorization: Bearer <access_token>",
        }


ERROR_RESPONSES = {
    400: OpenApiResponse(
        response=ErrorEnvelopeSerializer,
        description="Validation error.",
        examples=[
            OpenApiExample(
                "Validation error",
                value={
                    "success": False,
                    "data": {},
                    "errors": {"username": ["This field is required."]},
                    "message": "Validation failed.",
                },
            )
        ],
    ),
    401: OpenApiResponse(
        response=ErrorEnvelopeSerializer,
        description="Unauthenticated.",
        examples=[
            OpenApiExample(
                "Unauthenticated",
                value={
                    "success": False,
                    "data": {},
                    "errors": {
                        "detail": ["Authentication credentials were not provided."]
                    },
                    "message": "Authentication credentials were not provided.",
                },
            )
        ],
    ),
    403: OpenApiResponse(
        response=ErrorEnvelopeSerializer,
        description="Forbidden.",
        examples=[
            OpenApiExample(
                "Forbidden",
                value={
                    "success": False,
                    "data": {},
                    "errors": {
                        "detail": [
                            "Admin, manager, staff, or delivery staff access is required."
                        ]
                    },
                    "message": "Admin, manager, staff, or delivery staff access is required.",
                },
            )
        ],
    ),
    404: OpenApiResponse(
        response=ErrorEnvelopeSerializer,
        description="Not found.",
        examples=[
            OpenApiExample(
                "Not found",
                value={
                    "success": False,
                    "data": {},
                    "errors": {"detail": ["Not found."]},
                    "message": "The requested resource was not found.",
                },
            )
        ],
    ),
    409: OpenApiResponse(
        response=ErrorEnvelopeSerializer,
        description="Conflict.",
        examples=[
            OpenApiExample(
                "Conflict",
                value={
                    "success": False,
                    "data": {},
                    "errors": {
                        "non_field_errors": [
                            "The request conflicts with existing data."
                        ]
                    },
                    "message": "The request conflicts with the current state of the resource.",
                },
            )
        ],
    ),
    500: OpenApiResponse(
        response=ErrorEnvelopeSerializer,
        description="Unexpected server error.",
        examples=[
            OpenApiExample(
                "Server error",
                value={
                    "success": False,
                    "data": {},
                    "errors": {},
                    "message": "An unexpected error occurred.",
                },
            )
        ],
    ),
}


LOGIN_EXAMPLES = [
    OpenApiExample(
        "Login request",
        request_only=True,
        value={"username": "staff_user", "password": "<password>"},
    ),
    OpenApiExample(
        "Token pair",
        response_only=True,
        value={
            "success": True,
            "data": {
                "access": "<access_token>",
                "refresh": "<refresh_token>",
            },
        },
    ),
]

REFRESH_EXAMPLES = [
    OpenApiExample(
        "Refresh request",
        request_only=True,
        value={"refresh": "<refresh_token>"},
    ),
    OpenApiExample(
        "Rotated token pair",
        response_only=True,
        value={
            "success": True,
            "data": {
                "access": "<access_token>",
                "refresh": "<refresh_token>",
            },
        },
    ),
]


def mark_public_auth_endpoints(result, generator, request, public):
    for path in ("/api/v1/auth/login/", "/api/v1/auth/refresh/"):
        operation = result.get("paths", {}).get(path, {}).get("post")
        if operation is not None:
            operation["security"] = []
    return result


def dedupe_security_requirements(result, generator, request, public):
    for path_item in result.get("paths", {}).values():
        for operation in path_item.values():
            if not isinstance(operation, dict) or "security" not in operation:
                continue
            unique = []
            seen = set()
            for requirement in operation["security"]:
                key = tuple(sorted((requirement or {}).keys()))
                if key in seen:
                    continue
                seen.add(key)
                unique.append(requirement)
            operation["security"] = unique
    return result
