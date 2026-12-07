from rest_framework.authentication import BaseAuthentication
from rest_framework_simplejwt.authentication import JWTAuthentication


class BearerJWTAuthentication(JWTAuthentication):
    """Authenticate API requests with Authorization: Bearer <access_token>."""

    www_authenticate_realm = "api"


class BearerChallengeAuthentication(BaseAuthentication):
    """Advertise Bearer auth so public endpoints can return 401 instead of 403."""

    def authenticate(self, request):
        return None

    def authenticate_header(self, request):
        return 'Bearer realm="api"'
