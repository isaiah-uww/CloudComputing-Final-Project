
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
    
    CORS(
        app,
        resources={r"/api/*": {"origins": ["https://staging.d35dpyoszc9nx3.amplifyapp.com"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    )
    
    app.config.from_object("server.config.Config")

    db.init_app(app)

    from server.routes.auth import auth_bp
    from server.routes.tasks import tasks_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(tasks_bp, url_prefix="/api/tasks")

    @app.route("/")
    def index():
        return send_from_directory(CLIENT_DIR, "index.html")

    return app
