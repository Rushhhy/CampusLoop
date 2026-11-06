# CampusLoop

A personal networking CRM for university students, built for SOEN 287.

## Team

Team member name(s): to be completed by the student.

## Tech stack

- Semantic HTML, responsive CSS, and browser JavaScript
- Node.js back end
- JSON file storage (no SQL database)
- Session authentication with hashed passwords

## Milestone target

- Public landing page and workflow preview
- Registration, login, logout, and a protected dashboard
- Contact list with names, organizations, notes, stages, and follow-up dates
- A meaningful client-side interaction such as search or stage changes

Stages: New, Contacted, Replied, Follow-up Due, Closed.

## Current status

Implemented: public homepage with a fictional interactive preview; registration/login/logout; protected dashboard; per-user contact creation, listing, editing, deletion, search, and stage filtering. Contacts include organization, email, meeting context, notes, stage, and next follow-up date.

The dashboard uses an edit form to change stages. Drag-and-drop from the proposal is still future work. Stage labels, including Follow-up Due, are set manually; there are no scheduled reminders.

## Setup and run

1. Install Node.js 22 or newer.
2. Open a terminal in this project folder.
3. Run `npm start` (or `npm.cmd start` in PowerShell if script execution is restricted).
4. Visit `http://localhost:3000` and create an account with fictional demo details.
5. Stop the server with Ctrl+C.

There are no third-party dependencies, so `npm install` is not needed. Open pages through the server, not by double-clicking HTML files: authentication needs HTTP requests.

The server creates `data/campusloop.json` automatically. This file holds account hashes and contacts and is excluded from Git. Keep it to retain your data. Sessions are in memory, expire after eight hours, and end on server restart. Run only one server process against this data folder.

Run `npm test` (or `npm.cmd test`) for automated HTTP integration checks. Tests use isolated temporary data under `tests/` and remove it afterward.

### Optional configuration

`PORT` changes the default port. A local example in PowerShell is `$env:PORT = '3001'; npm.cmd start`.

This version is intended for a local course demo. Production mode requires an HTTPS reverse proxy, `NODE_ENV=production`, and `APP_ORIGIN` set to the exact HTTPS origin (no trailing slash). It enables Secure cookies. The Node server binds to loopback. File storage, in-memory sessions/rate limits, account recovery, and operational hardening would need further work before a public launch.

## Files

- `index.html`: page structure, navigation, and preview container
- `css/styles.css`: colors, spacing, and responsive layouts
- `js/preview.js`: fictional contact data, search, and stage changes using DOM events
- `server.js`: HTTP routes, validation, authorization, and static file allowlist
- `lib/auth.js`: salted password hashes and server-side sessions
- `lib/store.js`: serialized JSON writes through a temporary file
- `login.html`, `register.html`, `js/auth.js`: account forms and submission
- `dashboard.html`, `js/dashboard.js`: private contact management
- `js/api.js`: shared fetch/error handling
- `tests/app.test.js`: account, validation, ownership, and persistence checks
- `docs/implementation-guide.md`: code walkthrough and demo rehearsal

## Security decisions

- Passwords use Node's scrypt with a random salt and are never returned by the API.
- Login uses a random HttpOnly, SameSite=Strict session cookie.
- Mutating API requests must come from the app origin; form data must be JSON.
- Contact owner IDs come from the session, and edits/deletes require matching ownership.
- The server validates submitted fields, limits body size, and rate-limits registration/login.
- User-entered content is rendered with `textContent`, with a restrictive content security policy.
- Only explicitly listed front-end files can be served; JSON data and server source stay private.

References used while implementing: [Node crypto](https://nodejs.org/api/crypto.html), [Node HTTP](https://nodejs.org/api/http.html), and [MDN cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).

## Development

Make small commits as features are implemented and verified. Never commit real contact data, account records, passwords, session files, or environment secrets.

## Course submission

Submit the GitHub repository URL on Moodle and give the instructor/TA access. Create a `final` tag at the final code freeze.
