# CampusLoop

A personal networking CRM for university students, built for SOEN 287.

## Team

Team member name(s): to be completed by the student.

## Planned stack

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

The public homepage and interactive contact preview are implemented. Search fictional contacts by name or organization and move them between stages. Preview changes are stored only in memory and reset on reload.

Authentication, private contact storage, and the dashboard are not implemented yet.

## Setup and run

Open `index.html` in your browser for the current front-end preview. No installation is needed.

The Node.js server and its run instructions will be added with authentication.

## Files

- `index.html`: page structure, navigation, and preview container
- `css/styles.css`: colors, spacing, and responsive layouts
- `js/preview.js`: fictional contact data, search, and stage changes using DOM events

## Development

Make small commits as features are implemented and verified. Never commit real contact data, account records, passwords, session files, or environment secrets.

## Course submission

Submit the GitHub repository URL on Moodle and give the instructor/TA access. Create a `final` tag at the final code freeze.
