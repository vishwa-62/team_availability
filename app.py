import os
import sqlite3
from flask import Flask, jsonify, render_template, request


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DATABASE = os.path.join(BASE_DIR, "team_availability.db")

SAMPLE_MEMBERS = [
    ("Aarav Sharma", "Project Manager", 1),
    ("Maya Patel", "Frontend Developer", 1),
    ("Liam Chen", "Backend Developer", 0),
    ("Sophia Martinez", "Full Stack Developer", 1),
    ("Noah Williams", "UI/UX Designer", 0),
    ("Emma Thompson", "Software Tester", 1),
    ("Oliver Brown", "Database Administrator", 0),
    ("Zoe Wilson", "DevOps Engineer", 1),
]


def create_app(test_config=None):
    app = Flask(__name__)
    database = (
        test_config.get("DATABASE")
        if test_config and test_config.get("DATABASE")
        else os.environ.get("DATABASE_PATH", DEFAULT_DATABASE)
    )
    app.config.update(TESTING=bool(test_config and test_config.get("TESTING")), DATABASE=database)

    def get_db():
        connection = sqlite3.connect(app.config["DATABASE"])
        connection.row_factory = sqlite3.Row
        return connection

    def initialize_database():
        directory = os.path.dirname(app.config["DATABASE"])
        if directory:
            os.makedirs(directory, exist_ok=True)
        connection = get_db()
        try:
            connection.execute(
                """
                CREATE TABLE IF NOT EXISTS members (
                    id INTEGER PRIMARY KEY,
                    name TEXT NOT NULL,
                    role TEXT NOT NULL,
                    available INTEGER NOT NULL DEFAULT 0
                        CHECK (available IN (0, 1))
                )
                """
            )
            existing = connection.execute("SELECT COUNT(*) FROM members").fetchone()[0]
            if existing == 0:
                connection.executemany(
                    "INSERT INTO members (name, role, available) VALUES (?, ?, ?)",
                    SAMPLE_MEMBERS,
                )
            connection.commit()
        except sqlite3.Error:
            connection.rollback()
            raise
        finally:
            connection.close()

    def serialize_member(row):
        return {
            "id": row["id"],
            "name": row["name"],
            "role": row["role"],
            "available": bool(row["available"]),
        }

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/members", methods=["GET"])
    def get_members():
        try:
            connection = get_db()
            rows = connection.execute(
                "SELECT id, name, role, available FROM members ORDER BY id"
            ).fetchall()
            connection.close()
            return jsonify([serialize_member(row) for row in rows])
        except sqlite3.Error as error:
            return jsonify({"error": "Database error", "details": str(error)}), 500

    @app.route("/members/<int:member_id>", methods=["PATCH"])
    def update_member(member_id):
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict) or "available" not in payload:
            return jsonify({"error": "Request body must contain a boolean 'available' value"}), 400
        if not isinstance(payload["available"], bool):
            return jsonify({"error": "'available' must be a JSON boolean"}), 400

        connection = get_db()
        try:
            row = connection.execute(
                "SELECT id, name, role, available FROM members WHERE id = ?", (member_id,)
            ).fetchone()
            if row is None:
                return jsonify({"error": "Member not found"}), 404
            connection.execute(
                "UPDATE members SET available = ? WHERE id = ?",
                (1 if payload["available"] else 0, member_id),
            )
            connection.commit()
            updated = connection.execute(
                "SELECT id, name, role, available FROM members WHERE id = ?", (member_id,)
            ).fetchone()
            return jsonify(serialize_member(updated))
        except sqlite3.Error as error:
            connection.rollback()
            return jsonify({"error": "Database update failed", "details": str(error)}), 500
        finally:
            connection.close()

    initialize_database()
    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=True)
