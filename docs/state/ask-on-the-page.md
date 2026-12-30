---
id: ask-on-the-page
title: Ask on the page
kind: statechart
status: implemented
summary: How a question to Nessa waits, offers options, and leaves words behind.
parent: write-on-a-page
sourceRevision: "69357d98f2b00d27d3c2134be44c9bda73cadf27"
sources:
  - src/studio/model/ask.ts
  - src/studio/model/ask.test.ts
  - src/studio/model/page.ts
  - src/studio/model/script-page.ts
  - src/studio/options.tsx
  - src/studio/page.tsx
  - workshop/studio/write-desk.tsx
  - workshop/studio/ideas.ts
  - workshop/studio/aside-place.tsx
diagramLinks: {}
---

# Ask on the page

`@nessa` at the start of a paragraph turns it into a question. The name is reserved: it is offered first after `@`, and no character is made from it.

```mermaid
stateDiagram-v2
  [*] --> Writing: @nessa
  Writing --> Thinking: Enter
  Thinking --> Offered: the answer to this turn
  Offered --> Thinking: show others
  Thinking --> Writing: the question is edited
  Offered --> Writing: the question is edited
  Offered --> Words: an option is chosen
  Offered --> [*]: never mind
  Words --> Offered: undo
```

- `step(asks, event)` in `ask.ts` owns the turns. A turn is never used twice, so an answer to an older one is dropped.
- Options show only while the question reads as it did when it was asked.
- An option has its own colour until it is taken. Then it is the writer's text like any other.
- An option takes the question's place. Nothing else on the page moves.
- Setting an option aside leaves the others there. Whether it is set aside is read from what is set aside, not remembered.
- Writing goes on while Nessa thinks. Enter starts the next paragraph.

## The question and the show

A question is on the page and not in the script: it makes no shot, and it is not counted or saved as text. The episode or season keeps it beside the script, with the block it stands under.

```mermaid
sequenceDiagram
  participant Page
  participant Show
  Page->>Show: every block
  Show->>Show: scenesOf(blocks without questions)
  Show->>Show: asksOn(blocks, script), each under its block
  Show->>Page: withAsks(script, asks)
```

- A question moves with the block it stands under, and goes when that block does.

## What is set aside

Each episode and season keeps its own. The page called Set aside shows all of them, or one season's or one episode's. Putting something back there adds it to the end of the page it came from.

## Verification

`ask.test.ts` visits every order of writing, asking, answering and taking away for two questions with up to three asked, and requires the search to notice each broken rule. `page.test.ts` includes questions in every small page. `script-page.test.ts` requires that a question stays where it was asked and is no part of the script. `scripts/interactions.mjs` asks, chooses, undoes and sets aside in Chromium. The answers in the workshop are samples.
