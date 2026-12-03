import json
import os
import re
import secrets
from datetime import date
from pathlib import Path
from threading import RLock

import bcrypt
from flask import Flask, abort, jsonify, redirect, render_template, request, session, url_for

app = Flask(__name__)
app.config.update(
    SECRET_KEY=os.environ["CAMPUSLOOP_SECRET_KEY"],
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=os.environ.get("CAMPUSLOOP_HTTPS") == "1",
    MAX_CONTENT_LENGTH=32 * 1024,
)

DATA_FILE = Path(__file__).parent / "data" / "campusloop.json"
DATA_LOCK = RLock()
STAGES = ("New", "Contacted", "Replied", "Follow-up Due", "Closed")


def load_data():
    with DATA_LOCK:
        try:
            with DATA_FILE.open(encoding="utf-8") as file:
                return json.load(file)
        except FileNotFoundError:
            return {"users": {}, "contacts": []}


def save_data(data):
    # Replace the old file only after the new JSON has been written.
    DATA_FILE.parent.mkdir(exist_ok=True)
    temporary_file = DATA_FILE.with_suffix(".tmp")
    temporary_file.write_text(json.dumps(data, indent=2), encoding="utf-8")
    temporary_file.replace(DATA_FILE)


@app.before_request
def check_form_token():
    if request.method == "POST" and request.endpoint:
        expected = session.get("form_token")
        submitted = request.form.get("form_token", "")
        if not expected or not secrets.compare_digest(expected.encode(), submitted.encode()):
            abort(400, "This form has expired. Reload the page and try again.")
    elif request.endpoint and request.endpoint != "static" and "form_token" not in session:
        session["form_token"] = secrets.token_hex(16)


@app.after_request
def prevent_form_and_contact_caching(response):
    if request.endpoint != "static":
        response.cache_control.no_store = True
    return response


@app.route("/")
def home():
    return render_template("home.html")


def account_fields():
    return request.form.get("username", "").strip().lower(), request.form.get("password", "")


def valid_account(username, password):
    return re.fullmatch(r"[a-z0-9]{3,24}", username) and len(password) >= 8 and len(password.encode()) <= 72


@app.route("/register", methods=["GET", "POST"])
def register():
    if session.get("username"):
        return redirect(url_for("dashboard"))
    if request.method == "GET":
        return render_template("account.html", title="Create account")

    username, password = account_fields()
    if not valid_account(username, password):
        error = "Use 3–24 letters or digits for your username and at least 8 characters for your password (72 bytes maximum)."
        return render_template("account.html", title="Create account", username=username, error=error), 400

    password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    with DATA_LOCK:
        data = load_data()
        if username in data["users"]:
            error = "That username is already taken."
            return render_template("account.html", title="Create account", username=username, error=error), 409
        data["users"][username] = {"password_hash": password_hash}
        save_data(data)

    return redirect(url_for("login", registered=1))


@app.route("/login", methods=["GET", "POST"])
def login():
    if session.get("username"):
        return redirect(url_for("dashboard"))
    if request.method == "GET":
        return render_template("account.html", title="Log in", registered=request.args.get("registered") == "1")

    username, password = account_fields()
    user = load_data()["users"].get(username) if valid_account(username, password) else None
    if not user or not bcrypt.checkpw(password.encode(), user["password_hash"].encode()):
        error = "Username or password is incorrect."
        return render_template("account.html", title="Log in", username=username, error=error), 400

    session.clear()
    session["username"] = username
    return redirect(url_for("dashboard"))


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    return redirect(url_for("home"))


@app.route("/dashboard")
def dashboard():
    username = session.get("username")
    if not username:
        return redirect(url_for("login"))

    contacts = [contact for contact in load_data()["contacts"] if contact["owner"] == username]
    contacts.sort(key=lambda contact: contact["name"].lower())
    today = date.today().isoformat()
    due = [
        contact for contact in contacts
        if contact["stage"] != "Closed" and contact["next_date"] and contact["next_date"] <= today
    ]
    due.sort(key=lambda contact: contact["next_date"])
    return render_template("dashboard.html", contacts=contacts, due=due, stages=STAGES)


def contact_fields():
    fields = ("name", "email", "met", "notes", "stage", "next_date")
    contact = {field: request.form.get(field, "").strip() for field in fields}
    if not contact["name"] or len(contact["name"]) > 80:
        return contact, "Enter a name of up to 80 characters."
    if contact["email"] and (
        len(contact["email"]) > 120 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", contact["email"])
    ):
        return contact, "Enter a valid email address or leave it blank."
    if len(contact["met"]) > 120 or len(contact["notes"]) > 1000:
        return contact, "Use up to 120 characters for where you met and 1,000 for notes."
    if contact["stage"] not in STAGES:
        return contact, "Choose a stage from the list."
    if contact["next_date"]:
        try:
            if date.fromisoformat(contact["next_date"]).isoformat() != contact["next_date"]:
                return contact, "Choose a valid follow-up date."
        except ValueError:
            return contact, "Choose a valid follow-up date."
    return contact, None


def owned_contact(data, contact_id, username):
    for contact in data["contacts"]:
        if contact["id"] == contact_id and contact["owner"] == username:
            return contact
    abort(404, "Contact not found.")


@app.route("/contacts/new", methods=["GET", "POST"])
def add_contact():
    username = session.get("username")
    if not username:
        return redirect(url_for("login"))
    if request.method == "GET":
        return render_template("contact.html", title="Add contact", contact={"stage": "New"}, stages=STAGES)

    contact, error = contact_fields()
    if error:
        return render_template("contact.html", title="Add contact", contact=contact, stages=STAGES, error=error), 400
    contact["id"] = secrets.token_hex(16)
    contact["owner"] = username
    with DATA_LOCK:
        data = load_data()
        data["contacts"].append(contact)
        save_data(data)
    return redirect(url_for("dashboard"))


@app.route("/contacts/<contact_id>/edit", methods=["GET", "POST"])
def edit_contact(contact_id):
    username = session.get("username")
    if not username:
        return redirect(url_for("login"))
    if request.method == "GET":
        contact = owned_contact(load_data(), contact_id, username)
        return render_template("contact.html", title="Edit contact", contact=contact, stages=STAGES)

    updated, error = contact_fields()
    with DATA_LOCK:
        data = load_data()
        contact = owned_contact(data, contact_id, username)
        if error:
            updated["id"] = contact_id
            return render_template("contact.html", title="Edit contact", contact=updated, stages=STAGES, error=error), 400
        contact.update(updated)
        save_data(data)
    return redirect(url_for("dashboard"))


@app.route("/contacts/<contact_id>/delete", methods=["POST"])
def delete_contact(contact_id):
    username = session.get("username")
    if not username:
        return redirect(url_for("login"))
    with DATA_LOCK:
        data = load_data()
        contact = owned_contact(data, contact_id, username)
        data["contacts"].remove(contact)
        save_data(data)
    return redirect(url_for("dashboard"))


@app.route("/contacts/<contact_id>/stage", methods=["POST"])
def move_contact(contact_id):
    username = session.get("username")
    if not username:
        return jsonify(error="Log in again to move a contact."), 401
    stage = request.form.get("stage", "")
    with DATA_LOCK:
        data = load_data()
        contact = owned_contact(data, contact_id, username)
        if stage not in STAGES:
            return jsonify(error="Choose a stage from the list."), 400
        contact["stage"] = stage
        save_data(data)
    return jsonify(stage=stage)


@app.errorhandler(400)
@app.errorhandler(404)
@app.errorhandler(413)
def request_error(error):
    return render_template("error.html", title=error.name, message=error.description), error.code


@app.errorhandler(OSError)
def storage_error(error):
    app.logger.error("CampusLoop data file error: %s", error)
    message = "CampusLoop could not open or save its data. Please try again."
    return render_template("error.html", title="Data unavailable", message=message), 500


if __name__ == "__main__":
    app.run(debug=False, threaded=False)
