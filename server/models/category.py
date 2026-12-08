from server import db


class Category(db.Model):
    __tablename__ = "task_category"

    id = db.Column(db.Integer, primary_key=True)

    category = db.Column(
        db.String(50),
        nullable=False,
        unique=True
    )

    tasks = db.relationship(
        "Task",
        back_populates="category"
    )