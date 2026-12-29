# Working in this repository

- Time is whole frames with a `Rate`. Convert to seconds only at the edge that needs them.
- `src/timeline/model` and `src/studio/model` are pure: no React, no clock, no DOM. A change to them starts with the page in `docs/state` and the exhaustive tests.
- Colour, type, spacing and motion come from `src/theme/tokens.json`. Run `pnpm tokens` after a change; never edit `tokens.css`.
- Only footage and clip kinds carry colour. Red is the playhead and a recording, and nothing else.
- A row is a name and one short value. Choices are dropdowns. Rare actions appear on hover.
- Every icon button names itself in a tooltip.
- A new component gets one file in `workshop/examples`, a row in `workshop/gallery/catalogue.ts`, and a check in `scripts/interactions.mjs` for what a person does with it.
- No prose comments in code.
- Take ideas from other editors, never their code.
- Before a push: `pnpm check` and `pnpm interactions`.
