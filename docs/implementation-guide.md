# CampusLoop implementation guide

## Understand the request flow

1. The browser requests a page from `server.js`.
2. A form's submit event prevents normal navigation and collects its fields.
3. `api()` in `js/api.js` sends a JSON request using `fetch()`.
4. The server checks the request origin and validates the submitted fields.
5. For protected routes, the server reads the session cookie and identifies the user.
6. The server reads or updates that user's records through `lib/store.js`.
7. A JSON response returns to the browser, which updates the DOM or navigates.

## Authentication vs authorization

Authentication answers "Who is this user?" Registration hashes a password using scrypt and a random salt. Login calculates the hash again and compares it. The cookie contains a random session token, not a password or an account record.

Authorization answers "May this user access this record?" The contact listing filters by the signed-in user's ID. Edit and delete search by both contact ID and user ID. A contact ID alone is not enough. A new contact always receives its owner from the session, even if someone submits a different user ID.

## Why validate twice?

HTML constraints and JavaScript improve feedback, but someone can bypass the browser and call the API directly. The server therefore checks every account/contact submission again, including field types, lengths, stage values, email shape, and calendar dates. Client-side validation is a convenience; server-side validation is the enforcement.

## Why a JSON write queue?

Two requests can arrive before the first save finishes. `store.update()` queues changes so both contacts are preserved. It writes to a temporary file before replacing the main file. It publishes the new in-memory state only after the file write succeeds. This design assumes one server process, not multiple servers sharing a file.

## Why textContent?

Names and notes are untrusted text. Assigning them to `textContent` displays characters such as `<script>` literally instead of parsing HTML. Do not replace this with `innerHTML` when adding future features.

## JavaScript concepts to practice

- Event listeners: search input, form submission, and button clicks.
- Arrays: `filter` finds matching contacts; `map` replaces an edited contact.
- DOM: `createElement`, `appendChild`, `replaceChildren`, and `textContent`.
- Async work: `await fetch()` and `try/catch` keep server errors visible to the user.
- Modules: `import` shares the API helper without repeating it.

## Rehearse a milestone demo

1. Explain CampusLoop's users, problem, and features in up to five minutes.
2. Show the homepage and fictional preview.
3. Register a demo account; add a contact with context and a follow-up date.
4. Search for the contact, edit its stage, and reload to show persistence.
5. Show a rejected invalid form value.
6. Log out and open `/dashboard.html` to show the login redirect.
7. Sign into a second account to show its separate contact list.
8. Keep `server.js`, `lib/auth.js`, and `js/dashboard.js` ready for questions.

Practice explaining `contactFields()`, the ownership check in the PUT/DELETE route, and `renderContacts()`. Try a small change yourself, such as adding organization to the card styling, and verify its effect.

## Remaining proposal work

Drag-and-drop stage movement, any automatic follow-up reminders, and deployment are not implemented. The final report, accurate AI examples reviewed by the student, contribution details, and final tag also remain. Password reset and email verification are not part of this implementation.
