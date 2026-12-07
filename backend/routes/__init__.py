"""Flask API route blueprints."""

from .movies import movies_bp
from .history import history_bp
from .settings import settings_bp
from .dashboard import dashboard_bp

__all__ = ["movies_bp", "history_bp", "settings_bp", "dashboard_bp"]
