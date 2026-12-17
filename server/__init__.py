
from flask import Flask, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from pathlib import Path
from flask_cors import CORS


db = SQLAlchemy()

CLIENT_DIR = Path(__file__).resolve().parent.parent / "client"


def create_app():
    app = Flask(
        __name__,
        static_folder=str(CLIENT_DIR),
        static_url_path=""
    )

    # Load application configuration first
    app.config.from_object("server.config.Config")

    # Configure session cookies for cross-origin requests
    app.config.update(
        SESSION_COOKIE_SAMESITE="None",
        SESSION_COOKIE_SECURE=True,
        SESSION_COOKIE_HTTPONLY=True
    )

    # Configure CORS for all API endpoints
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": [
                    "https://staging.d35dpyoszc9nx3.amplifyapp.com"
                ]
            }
        },
        supports_credentials=True,
        allow_headers=[
            "Content-Type",
            "Authorization"
        ],
        methods=[
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ]
    )

    # Initialize database
    db.init_app(app)

    # Register blueprints
    from server.routes.auth import auth_bp
    from server.routes.tasks import tasks_bp

    app.register_blueprint(
        auth_bp,
        url_prefix="/api/auth"
    )

    app.register_blueprint(
        tasks_bp,
        url_prefix="/api/tasks"
    )

    # Serve frontend
    @app.route("/")
    def index():
        return send_from_directory(CLIENT_DIR, "index.html")

    return app
