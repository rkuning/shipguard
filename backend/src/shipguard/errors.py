from __future__ import annotations

from typing import Any


class ApiError(Exception):
    status_code: int = 500
    error_code: str = "INTERNAL_ERROR"

    def __init__(
        self,
        message: str,
        *,
        details: list[dict[str, str]] | None = None,
        status_code: int | None = None,
        error_code: str | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or []
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code

    def to_payload(self) -> dict[str, Any]:
        body: dict[str, Any] = {
            "code": self.error_code,
            "message": self.message,
        }
        if self.details:
            body["details"] = self.details
        return {"error": body}


class ValidationError(ApiError):
    status_code = 400
    error_code = "VALIDATION_ERROR"


class NotFoundError(ApiError):
    status_code = 404
    error_code = "NOT_FOUND"


class RateLimitError(ApiError):
    status_code = 429
    error_code = "RATE_LIMIT_EXCEEDED"

    def __init__(self, retry_after: int, message: str = "Rate limit exceeded. Try again shortly.") -> None:
        super().__init__(message)
        self.retry_after = max(1, int(retry_after))
