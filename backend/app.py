"""
Flask application entry point for Movie Booking Availability Monitor.

Responsibilities:
- Initialize Flask, CORS, SQLAlchemy, and SQLite tables.
- Register API blueprints (/api/dashboard, /api/movies, /api/history, /api/settings).
- Start the background monitoring scheduler safely without duplicate jobs.
"""

import atexit
import logging
from logging.handlers import RotatingFileHandler
import os
from pathlib import Path
from flask import Flask, jsonify
from flask_cors import CORS
from config import Config
from database import db, init_db
from monitoring.scheduler import init_scheduler, shutdown_scheduler
from routes import dashboard_bp, history_bp, movies_bp, settings_bp


def configure_logging() -> None:
    log_dir = Path(__file__).resolve().parent / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    handlers = [
        RotatingFileHandler(
            log_dir / "monitor.log",
            maxBytes=2 * 1024 * 1024,
            backupCount=3,
            encoding="utf-8",
        )
    ]
    if os.name != "nt" or not os.environ.get("RUN_SILENT_LOGS"):
        handlers.append(logging.StreamHandler())

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        handlers=handlers,
        force=True,
    )


def create_app(config_class=Config, start_scheduler: bool = True) -> Flask:
    """Application factory creating a configured Flask instance."""
    configure_logging()
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": app.config.get("CORS_ORIGINS", ["http://localhost:5173"])
            }
        },
    )

    db.init_app(app)
    init_db(app)

    app.register_blueprint(dashboard_bp)
    app.register_blueprint(movies_bp)
    app.register_blueprint(history_bp)
    app.register_blueprint(settings_bp)

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Endpoint not found."}), 404

    @app.errorhandler(500)
    def handle_server_error(_err):
        return jsonify({"error": "Internal server error."}), 500

    # Start scheduler unless running in tests or inside Flask's outer reloader process
    if start_scheduler and not app.config.get("TESTING", False):
        is_reloader_parent = (
            app.debug and os.environ.get("WERKZEUG_RUN_MAIN") != "true"
        )
        if not is_reloader_parent:
            init_scheduler(app)
            atexit.register(shutdown_scheduler)

    return app


if __name__ == "__main__":
    application = create_app(start_scheduler=True)
    application.run(
        host=application.config["API_HOST"],
        port=application.config["API_PORT"],
        debug=application.config["FLASK_DEBUG"],
        use_reloader=False,
        threaded=True,
    )
