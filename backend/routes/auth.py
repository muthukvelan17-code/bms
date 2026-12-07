"""API authentication helper for protecting mutating backend routes."""

from functools import wraps
from flask import current_app, jsonify, request


def require_api_key_if_configured(fn):
    """
    If API_AUTH_KEY is set in backend environment variables, require matching
    X-API-Key header on protected endpoints. Left open when unset for local dev.
    """

    @wraps(fn)
    def wrapper(*args, **kwargs):
        expected = (current_app.config.get("API_AUTH_KEY") or "").strip()
        if expected:
            provided = (request.headers.get("X-API-Key") or "").strip()
            if provided != expected:
                return jsonify({"error": "Unauthorized: invalid or missing API key."}), 401
        return fn(*args, **kwargs)

    return wrapper
