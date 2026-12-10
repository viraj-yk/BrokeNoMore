# UnoRouter proxy (production copy)

This folder is the deployment bundle for Sites. The Worker must reference a
module **inside** this folder, so `coach-api.js` here is an exact copy of
`../server/coach-api.js`.

Do not edit this copy. Run `bun run sites:prepare` after changing
`server/coach-api.js`; it rebuilds `dist/`, refreshes `assets/`, and copies the
proxy so the Worker and the dev server stay in sync.
