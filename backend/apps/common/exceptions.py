from uuid import uuid4

from rest_framework import status
from rest_framework.exceptions import Throttled, ValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


class RequestWorkflowError(ValidationError):
    """Domain-level workflow validation error."""

    default_code = "request_workflow_error"


def _error_code(exc, response) -> str:
    if isinstance(exc, ValidationError):
        return "VALIDATION_ERROR"
    if isinstance(exc, Throttled):
        return "RATE_LIMITED"
    if response is not None and response.status_code == status.HTTP_404_NOT_FOUND:
        return "NOT_FOUND"
    if response is not None and response.status_code == status.HTTP_403_FORBIDDEN:
        return "FORBIDDEN"
    if response is not None and response.status_code == status.HTTP_401_UNAUTHORIZED:
        return "UNAUTHORIZED"
    code = getattr(exc, "default_code", None)
    if code:
        return str(code).upper()
    return "ERROR"


def _message_for(exc, response) -> str:
    if isinstance(exc, ValidationError):
        return "Some fields need your attention."
    if isinstance(exc, Throttled):
        return f"Too many attempts. Please try again in {exc.wait} seconds."
    if response is not None:
        detail = getattr(response, "data", {})
        if isinstance(detail, dict) and "detail" in detail:
            return str(detail["detail"])
        return "The request could not be completed."
    return "An unexpected error occurred."


def api_exception_handler(exc, context):
    response = drf_exception_handler(exc, context)
    request = context.get("request")
    request_id = (
        getattr(request, "request_id", None)
        if request is not None
        else None
    ) or str(uuid4())

    if response is None:
        return Response(
            {
                "error": {
                    "code": "SERVER_ERROR",
                    "message": "An unexpected error occurred.",
                    "details": None,
                    "request_id": request_id,
                }
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    details = response.data
    if isinstance(details, dict) and set(details.keys()) == {"detail"}:
        details = details["detail"]

    response.data = {
        "error": {
            "code": _error_code(exc, response),
            "message": _message_for(exc, response),
            "details": details,
            "request_id": request_id,
        }
    }
    if isinstance(exc, Throttled):
        response["Retry-After"] = str(exc.wait)
    return response
