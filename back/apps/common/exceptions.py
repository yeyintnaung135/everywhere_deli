import logging

from django.db import IntegrityError
from django.db.models.deletion import ProtectedError
from rest_framework import status
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.views import exception_handler

logger = logging.getLogger("apps.common")


class ConflictError(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The request conflicts with the current state of the resource."
    default_code = "conflict"


def _stringify(value):
    if isinstance(value, dict):
        return {key: _stringify(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_stringify(item) for item in value]
    return str(value)


def _normalize_errors(data):
    if data is None:
        return {}
    if isinstance(data, list):
        return {"non_field_errors": [str(item) for item in data]}
    if isinstance(data, dict):
        errors = {}
        for key, value in data.items():
            if key == "detail":
                errors[key] = [str(value)] if not isinstance(value, (list, dict)) else _stringify(value)
            elif isinstance(value, (list, tuple)):
                errors[key] = [str(item) if not isinstance(item, (dict, list)) else _stringify(item) for item in value]
            elif isinstance(value, dict):
                errors[key] = _stringify(value)
            else:
                errors[key] = [str(value)]
        return errors
    return {"non_field_errors": [str(data)]}


def _message_for_status(status_code, errors):
    if status_code == status.HTTP_400_BAD_REQUEST:
        return "Validation failed."
    if status_code == status.HTTP_401_UNAUTHORIZED:
        detail = errors.get("detail")
        if isinstance(detail, list) and detail:
            return str(detail[0])
        return "Authentication credentials were not provided or are invalid."
    if status_code == status.HTTP_403_FORBIDDEN:
        detail = errors.get("detail")
        if isinstance(detail, list) and detail:
            return str(detail[0])
        return "You do not have permission to perform this action."
    if status_code == status.HTTP_404_NOT_FOUND:
        return "The requested resource was not found."
    if status_code == status.HTTP_409_CONFLICT:
        detail = errors.get("detail")
        if isinstance(detail, list) and detail:
            return str(detail[0])
        return "The request conflicts with the current state of the resource."
    return "Request failed."


def api_exception_handler(exc, context):
    if isinstance(exc, ProtectedError):
        return _envelope_response(
            ConflictError.default_detail,
            {"non_field_errors": ["This record is referenced by other records and cannot be deleted."]},
            status.HTTP_409_CONFLICT,
        )

    if isinstance(exc, IntegrityError):
        logger.warning("Database integrity error on API request")
        return _envelope_response(
            ConflictError.default_detail,
            {"non_field_errors": ["The request conflicts with existing data."]},
            status.HTTP_409_CONFLICT,
        )

    response = exception_handler(exc, context)
    if response is None:
        # Log the exception server-side only; never return internal details to clients.
        logger.error("Unhandled API exception", exc_info=exc)
        return _envelope_response(
            "An unexpected error occurred.",
            {},
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    errors = _normalize_errors(response.data)
    message = _message_for_status(response.status_code, errors)
    if isinstance(exc, ValidationError):
        message = "Validation failed."
    elif isinstance(exc, ConflictError):
        detail = errors.get("detail")
        if isinstance(detail, list) and detail:
            message = str(detail[0])
    response.data = {
        "success": False,
        "data": {},
        "errors": errors,
        "message": message,
    }
    return response


def _envelope_response(message, errors, status_code):
    from rest_framework.response import Response

    return Response(
        {
            "success": False,
            "data": {},
            "errors": errors,
            "message": message,
        },
        status=status_code,
    )
