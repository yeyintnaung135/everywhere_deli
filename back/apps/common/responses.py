from rest_framework.response import Response


def success_response(data=None, meta=None, status=200):
    payload = {
        "success": True,
        "data": {} if data is None else data,
    }
    if meta is not None:
        payload["meta"] = meta
    return Response(payload, status=status)


def error_response(message, errors=None, status=400):
    return Response(
        {
            "success": False,
            "data": {},
            "errors": errors or {},
            "message": message,
        },
        status=status,
    )
