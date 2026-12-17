
from datetime import datetime, date, timezone

from flask import Blueprint, request, jsonify, session

from server import db
from server.models.task import Task
from server.models.category import Category


tasks_bp = Blueprint("tasks", __name__)

# Frontend priority names and database values
PRIORITIES = {
    "Low": 0,
    "Medium": 1,
    "High": 2
}


def get_current_user_id():
    return session.get("user_id")


def get_user_task(task_id):
    user_id = get_current_user_id()

    if not user_id:
        return None

    return Task.query.filter_by(
        id=task_id,
        user_id=user_id
    ).first()


def serialize_task(task):
    return {
        "id": task.id,
        "title": task.task,
        "description": task.task_details,
        "date": task.due_date.isoformat(),
        "priority": {
            0: "Low",
            1: "Medium",
            2: "High"
        }.get(task.priority, "Low"),
        "category": task.category.category,
        "completed": task.task_complete,
        "is_daily": task.is_daily
    }


# GET ALL TASKS
@tasks_bp.route("/", methods=["GET"])
def get_tasks():

    user_id = get_current_user_id()

    if not user_id:
        return jsonify({"error": "Not logged in"}), 401

    tasks = Task.query.filter_by(user_id=user_id).order_by(
        Task.created_at.desc()
    ).all()

    return jsonify([serialize_task(task) for task in tasks]), 200


# GET ONE TASK
@tasks_bp.route("/<int:task_id>", methods=["GET"])
def get_task(task_id):

    task = get_user_task(task_id)

    if not task:
        return jsonify({"error": "Task not found"}), 404

    return jsonify(serialize_task(task)), 200


# CREATE TASK
@tasks_bp.route("/", methods=["POST"])
def create_task():

    user_id = get_current_user_id()

    if not user_id:
        return jsonify({"error": "Not logged in"}), 401

    data = request.get_json(silent=True) or {}

    title = data.get("title", "").strip()
    description = data.get("description", "")
    due_date = data.get("date")
    priority = data.get("priority", "Low")
    category_name = data.get("category", "Personal")

    if not title or not due_date:
        return jsonify({"error": "Task name and due date are required"}), 400

    if priority not in PRIORITIES:
        return jsonify({"error": "Invalid priority"}), 400

    try:
        due_date = date.fromisoformat(due_date)
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid due date"}), 400

    category = Category.query.filter_by(
        category=category_name
    ).first()

    if not category:
        return jsonify({"error": "Invalid category"}), 400

    task = Task(
        user_id=user_id,
        category_id=category.id,
        task=title,
        task_details=description,
        due_date=due_date,
        priority=PRIORITIES[priority]
    )

    db.session.add(task)
    db.session.commit()

    return jsonify({
        "message": "Task created successfully",
        "task": serialize_task(task)
    }), 201



# UPDATE TASK
@tasks_bp.route("/<int:task_id>", methods=["PUT"])
def update_task(task_id):

    task = get_user_task(task_id)

    if not task:
        return jsonify({"error": "Task not found"}), 404

    data = request.get_json(silent=True) or {}

    # Update task completion status
    if "Complete" in data:

        if not isinstance(data["Complete"], bool):
            return jsonify({"error": "Invalid completion value"}), 400

        task.task_complete = data["Complete"]

        db.session.commit()

        return jsonify({
            "message": "Task completion updated successfully",
            "task": serialize_task(task)
        }), 200

    # Get task information
    title = data.get("title", "").strip()
    description = data.get("description", "")
    due_date = data.get("date")
    priority = data.get("priority")
    category_name = data.get("category")

    # Validate required fields
    if not title or not due_date:
        return jsonify({"error": "Task name and due date are required"}), 400

    if priority not in PRIORITIES:
        return jsonify({"error": "Invalid priority"}), 400

    # Validate due date
    try:
        due_date = date.fromisoformat(due_date)
    except (ValueError, TypeError):
        return jsonify({"error": "Invalid due date"}), 400

    # Find category
    category = Category.query.filter_by(
        category=category_name
    ).first()

    if not category:
        return jsonify({"error": "Invalid category"}), 400

    # Update task information
    task.task = title
    task.task_details = description
    task.due_date = due_date
    task.priority = PRIORITIES[priority]
    task.category_id = category.id

    db.session.commit()

    return jsonify({
        "message": "Task updated successfully",
        "task": serialize_task(task)
    }), 200


# COMPLETE / UNCOMPLETE TASK
@tasks_bp.route("/<int:task_id>/complete", methods=["PATCH"])
def toggle_complete(task_id):

    task = get_user_task(task_id)

    if not task:
        return jsonify({"error": "Task not found"}), 404

    data = request.get_json(silent=True) or {}

    completed = data.get("completed")

    if not isinstance(completed, bool):
        return jsonify({"error": "A boolean completed value is required"}), 400

    task.task_complete = completed
    task.complete_at = (
        datetime.now(timezone.utc) if completed else None
    )

    db.session.commit()

    return jsonify({
        "message": "Task status updated",
        "task": serialize_task(task)
    }), 200


# DELETE TASK
@tasks_bp.route("/<int:task_id>", methods=["DELETE"])
def delete_task(task_id):

    task = get_user_task(task_id)

    if not task:
        return jsonify({"error": "Task not found"}), 404

    db.session.delete(task)
    db.session.commit()

    return jsonify({"message": "Task deleted successfully"}), 200
