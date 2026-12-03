# CampusLoop

CampusLoop is a private contact and follow-up tracker for university students.

**Team member:** Rushan Kazim

**Live app:** [CampusLoop on PythonAnywhere](https://rushankazim.pythonanywhere.com/)

**Tech stack:** Python 3, Flask, Jinja, bcrypt, JSON files, HTML, CSS, and vanilla JavaScript.

## Features

- Public home page with an example contact pipeline.
- Account registration and login with a private dashboard.
- Add, view, edit, and delete contacts with notes and follow-up dates.
- Search contacts as you type and move them through five stages by dragging a card or using the Edit form.
- See open contacts whose follow-up dates are due today or overdue.

## Run locally

Open PowerShell in this folder with Python 3 installed:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:CAMPUSLOOP_SECRET_KEY = (\.\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_hex(32))").Trim()
.\.venv\Scripts\python.exe app.py
```

Open http://127.0.0.1:5000. Keep the same secret in the environment while the server is running. Generating a new secret invalidates old sessions, while accounts and contacts stay saved. The local server runs with debug mode off. For an HTTPS deployment, use a stable environment-provided key, set `CAMPUSLOOP_HTTPS=1`, and use one server process with persistent storage.

See the [PythonAnywhere deployment instructions](deploy/README.md) to host the app.

## Try the workflow

1. View the example board on the public home page.
2. Create an account, log in, and add a contact with a follow-up date of today. Open the dashboard to see it in the follow-up list and the pipeline.
3. Search by name, email, meeting place, or notes. Clear the search, then drag the card to another stage. On a phone or with a keyboard, use the stage list on the Edit page.
4. Edit the contact or expand **Delete contact** on the Edit page to remove it.

The due list includes open contacts whose follow-up dates are today or earlier. Moving a contact to Closed removes it from the due list.

## How it works

- `app.py` handles Flask routes, server-side form validation, authorization, and JSON storage. `templates/` holds the shared page layout and forms. `static/` contains the stylesheet and dashboard script.
- On the first successful save, Flask creates `data/campusloop.json`. It contains a `users` object keyed by username, with a bcrypt password hash for each account, and a `contacts` list. Each contact contains its ID, owner username, name, email, meeting place, notes, stage, and next-action date. Optional fields may be empty strings.
- The dashboard uses the signed session username to select contacts. Edit, delete, and stage changes check the session username against the contact owner on the server. Jinja escapes displayed text, and POST forms include a token tied to the session.
- Storage is designed for a single process. It protects changes with a lock and replaces the JSON file after a complete write.

For a simple two-account check, copy a contact's Edit URL while signed in as its owner. Log out and log in to a second account. The second account should have its own dashboard, and opening the first account's Edit URL should return “Contact not found.”

## Known limitations

- Data is stored in JSON files rather than a database.
- The application is designed to run on a single server process.
- Follow-up reminders are displayed on the dashboard but are not sent by email.
- Contacts are private and cannot be shared between accounts.
