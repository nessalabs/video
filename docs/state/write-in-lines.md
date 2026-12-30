---
id: write-in-lines
title: Write in lines
kind: statechart
status: implemented
summary: How a list of written lines splits, joins and moves, and how a script becomes scenes.
parent: video
sourceRevision: "5f2ccb0f92121e97141e202de07fd844e32b3ae9"
sources:
  - src/studio/model/lines.ts
  - src/studio/model/lines.test.ts
  - src/studio/model/script.ts
  - src/studio/model/script.test.ts
  - src/studio/writing.tsx
  - workshop/studio/writing.ts
  - workshop/studio/script-place.tsx
diagramLinks: {}
---

# Write in lines

A season's story and what happens in an episode are lists of lines. `step(written, event)` in `lines.ts` is the only thing that changes such a list, and says where the caret goes next.

```mermaid
stateDiagram-v2
  [*] --> Writing
  Writing --> Writing: type
  Writing --> NewLine: Enter splits at the caret
  NewLine --> Writing: caret at its start
  Writing --> Joined: Backspace at the start
  Joined --> Writing: caret where the two met
  Writing --> Writing: paste, one line each
  Writing --> Writing: ⌥ and an arrow moves the line
```

- Splitting, joining and moving never lose a word.
- The caret is always in a line that exists.
- Typing in one line is one undo. Every other change is an undo of its own.
- A list with one empty line is stored as no lines.

## A script

`readScript(text)` in `script.ts` turns words into scenes, shots and lines, and changes nothing. It reads numbered scenes, shot labels such as 1A, `Name: words`, and screenplay form. `fromScript` in `workshop/studio/writing.ts` then adds them to an episode as one change, with anyone new as a side character.

In the script itself, Enter after a shot starts the next shot, and Enter after a line starts an answer from whoever spoke before. Typing a name and a colon makes the words theirs. Backspace in an empty one removes it. A scene always keeps one shot.

## Verification

`lines.test.ts` visits every list of up to three short lines and requires the search to notice each broken rule. `script.test.ts` writes out every small script and reads it back. `scripts/interactions.mjs` writes a scene and a season with the keyboard in Chromium.
