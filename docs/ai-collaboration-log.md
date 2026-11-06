# AI collaboration log

Record 3–5 representative examples for the final report. Do not claim changes or verification that have not happened.

## Repository setup

- Request: Begin CampusLoop from scratch and prepare GitHub version control.
- Assistant output: Initial README, ignored secret/runtime paths, and milestone checklist.
- Student review and changes: Pending.
- Verification: Pending student review. Application functionality has not been implemented.

## Public homepage and interactive preview

- Request: Start with plain HTML, CSS, and JavaScript aligned with the course's DOM and event topics.
- Assistant output: Responsive homepage, fictional contact board, search, and stage selectors.
- Implementation choices: Use `textContent` for displayed data; use labeled native selects so changing stages works without drag-and-drop; restore focus after re-rendering a moved card.
- Student review and changes: Pending. Walk through `createContactCard`, `renderBoard`, and the event listeners before presenting this work.
- Verification: JavaScript syntax check passed. Local browser verification was blocked by socket access restrictions in the assistant environment; responsive layout and interactions still need browser review.

## Authentication and private contacts

- Request: Continue after the student confirmed the homepage works.
- Assistant output: Node HTTP server, session authentication, salted scrypt hashes, JSON persistence, forms, and private contact CRUD/search/filtering.
- Assistant review and corrections: Changed body parsing to combine byte buffers before decoding UTF-8 so a multi-byte character split between network chunks is preserved. Adjusted the dashboard toolbar breakpoint after observing a cramped search box in the browser.
- Verification: All nine automated tests passed (one parent workflow plus eight subtests), covering invalid input, private files, hashing/cookies, ownership, concurrent saves, logout/login, and restart persistence. Initial tests hit rename restrictions in the sandbox's system temp folder; moving disposable test data into the ignored workspace test directory resolved that environment problem. Browser checks verified registration, contact creation, editing a stage, search, logout, and login with saved contacts.
- Student review and changes: Pending. These assistant corrections are not student-authored work. Review and modify the implementation yourself and record your actual decisions here.
