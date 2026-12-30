---
id: tuck-away
title: A box that tucks itself away
kind: statechart
status: implemented
summary: When the box at the bottom of a page gets out of the way, and when it may not.
parent: video
sourceRevision: "5f2ccb0f92121e97141e202de07fd844e32b3ae9"
sources:
  - src/studio/model/tuck.ts
  - src/studio/model/tuck.test.ts
  - src/studio/floating-box.tsx
diagramLinks: {}
---

# A box that tucks itself away

`step(tuck, event)` in `tuck.ts` decides whether the box shows or is an icon at the side. `FloatingBox` turns scrolling, typing and time into its events and keeps no state of its own.

```mermaid
stateDiagram-v2
  [*] --> Shown
  Shown --> Tucked: scrolled down 24 px
  Shown --> Tucked: not used for a while
  Tucked --> Shown: scrolled up 24 px
  Tucked --> Shown: its icon is pressed
  Tucked --> Shown: it is needed
```

- It is needed while it holds words, and while the page has nothing else to start from. A needed box never tucks.
- Time does not tuck a box that has focus. Scrolling does.
- A scroll within 600 ms of using the box came from the page, so it only moves the place that travel is measured from.
- Only pressing the icon puts the caret in the box. A box that comes back by itself takes no focus.
- A box that waits starts tucked, and scrolling up does not bring it. The script's box waits, so nothing comes between the writer and the page.
- Tucking changes nothing's height, so it can never cause a scroll.

## Verification

`tuck.test.ts` visits every reachable state breadth-first, checks these rules, and requires the search to notice each of nine broken versions. `scripts/interactions.mjs` scrolls, waits and types in Chromium, and measures that the page keeps its height.
