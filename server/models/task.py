from datetime import datetime, timezone
from server import db


class Task(db.Model):
    __tablename__ = "task"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    category_id = db.Column(
        db.Integer,
        db.ForeignKey("task_category.id"),
        nullable=False
    )

    task = db.Column(db.String(255), nullable=False)

    task_details = db.Column(db.Text)

    task_complete = db.Column(
        db.Boolean,
        default=False,
        nullable=False
    )

    priority = db.Column(
        db.SmallInteger,
        default=0,
        nullable=False
    )

    is_daily = db.Column(
        db.Boolean,
        default=False,
        nullable=False
    )

    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc)
    )

    complete_at = db.Column(db.DateTime)


    # Relationships
    user = db.relationship(
        "User",
        back_populates="tasks"
    )

    category = db.relationship(
        "Category",
        back_populates="tasks"
    )

    due_date = db.Column(
        db.Date,
        nullable=False
    )