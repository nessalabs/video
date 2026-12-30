---
id: write-on-a-page
title: Write on a page
kind: statechart
status: implemented
summary: How keys and words change one page, and how the page and the show stay the same.
parent: video
sourceRevision: "8020aec3bed73434fd40c2afb64ede0ad6ac1277"
sources:
  - src/studio/model/page.ts
  - src/studio/model/page.test.ts
  - src/studio/model/script-page.ts
  - src/studio/model/script-page.test.ts
  - src/studio/page.tsx
  - workshop/studio/writing.ts
  - workshop/studio/write-desk.tsx
  - workshop/studio/script-place.tsx
  - workshop/studio/season-place.tsx
diagramLinks: {}
---

# Write on a page

A script and a season's story are each one page of blocks. A block is a scene or episode heading, a paragraph, or a line that someone says. `page.ts` decides what each key does. ProseMirror draws the page and holds the caret.

```mermaid
stateDiagram-v2
  [*] --> Heading
  Heading --> Paragraph: Enter
  Paragraph --> Paragraph: Enter
  Paragraph --> Line: Tab, @, or a name and a colon
  Line --> Line: Enter, whoever spoke before answers
  Line --> Line: Tab when empty, the next person
  Line --> Paragraph: Enter when empty, or Backspace at the start
  Paragraph --> Heading: # or INT. at the start
  Heading --> Paragraph: Backspace at the start
```

- No key loses a word, and no key adds more than one block.
- A script always starts with a scene.
- Every line has a speaker, and nothing else does.
- A written block keeps its identity when its neighbours change.
- Words set aside are exactly the words that were selected.
- Nothing stands above the page. What stands around it fades while a person types, and comes back when they move the pointer.
- A click below the last words goes on writing there, in one empty paragraph.
- `@nessa` starts [a question](ask-on-the-page.md), which is not part of the script.

## The page and the show

The show is the only place the words are kept. Each change on the page becomes the whole show again, and the page is drawn from it.

```mermaid
sequenceDiagram
  participant Person
  participant Page
  participant Show
  Person->>Page: a key
  Page->>Show: the blocks
  Show->>Show: scenesOf(blocks), pictures kept by identity
  Show->>Page: blocksOf(scenes)
  Page->>Page: the same words, so only identities are taken over
  Person->>Show: undo
  Show->>Page: other words, so the page shows those
```

- `blocksOf(scenesOf(blocks))` says what the page says.
- The first paragraph of a scene says what goes on. Every other one is a shot. A line joins the shot above it, or has a close-up of its own.
- A shot keeps its picture while its words are on the page. A shot with no words is not shown on the page, and stays.
- An episode that leaves the page keeps its scenes on the season's shelf until it is put back.
- Typing without a pause is one undo. A new block, a paste, or words set aside start another.
- A scene written here is drawn again from its words when the writer pauses, until the writer leaves the page.

## Verification

`page.test.ts` visits every page of up to four short blocks that keys, clicks and cuts can reach, for a script and for a story, and requires the search to notice each broken rule. `script-page.test.ts` turns every small page into scenes and back. `scripts/interactions.mjs` writes, pastes, undoes, drags and sets aside in Chromium, and times a letter in a script of 44 scenes.
