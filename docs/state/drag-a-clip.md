---
id: drag-a-clip
title: Drag a clip
kind: statechart
status: implemented
summary: A drag shows a preview and changes the project once, on release.
parent: video
sourceRevision: "e0b4aa5b179e50d11cd6c69772e33e0f2899ac5e"
sources:
  - src/timeline/model/clip-drag.ts
  - src/timeline/model/clips.ts
  - src/timeline/model/clip-drag.test.ts
  - src/timeline/timeline.tsx
diagramLinks: {}
---

# Drag a clip

One drag can move a clip or trim either end. `step(drag, event, shape)` in `clip-drag.ts` decides every change and is the only owner of the drag.

```mermaid
stateDiagram-v2
  [*] --> Resting
  Resting --> Held: press an unlocked clip
  Held --> Dragging: move
  Dragging --> Dragging: move
  Held --> Resting: release, nothing changes
  Dragging --> Resting: release, commit the preview
  Held --> Resting: Escape or lost pointer
  Dragging --> Resting: Escape or lost pointer
  Held --> Resting: the project changed
  Dragging --> Resting: the project changed
```

- The preview never leaves the project in a state it would refuse: no overlap, no negative start, no trim past the source, no locked track.
- A drag remembers the project's revision. If the project changes underneath it, the drag is dropped before the next event is read, so an old preview is never committed.
- On a packed track, such as the shots of an episode, clips touch and dragging one reorders them. Its end may be pulled over the next clip, because the rest move along.
- Snapping only offers a place. If the clip does not fit there, it stays where the pointer put it.
- A release commits at most once, and only if something moved.

## Verification

`clip-drag.test.ts` walks every reachable state of small projects breadth-first and checks these rules in each. It also breaks the machine on purpose, one rule at a time, and requires the search to notice. `scripts/interactions.mjs` repeats move, snap, trim, Escape and undo in Chromium.
