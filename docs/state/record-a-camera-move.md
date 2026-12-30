---
id: record-a-camera-move
title: Record a camera move
kind: statechart
status: implemented
summary: A recorded move is held apart from the shot until it is kept.
parent: video
sourceRevision: "334353b8d241c1abd3ac05a7fbf63ef89997a3df"
sources:
  - src/studio/model/camera-recording.ts
  - src/studio/model/camera-recording.test.ts
  - src/studio/record-button.tsx
  - workshop/studio/scene-window.tsx
diagramLinks: {}
---

# Record a camera move

A person presses Record, drags the picture, and presses End. `step(recording, event)` in `camera-recording.ts` is the only owner of the recording.

```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Recording: start
  Recording --> Recording: moved
  Recording --> Recorded: end
  Recording --> Ready: end before the first frame
  Recorded --> Ready: keep, the shot takes the move
  Recorded --> Ready: discard
  Recording --> Ready: discard, or the shot was left
  Recorded --> Ready: the shot was left
```

- The shot does not change until Keep, and Keep hands the move over once.
- A recording belongs to the shot it began on. Leaving that shot drops it.
- Samples only go forward in time, and the first is at the first frame.
- Going past the scene's time never stops a recording. It shows how far over it is, and raising the time clears that.

## Verification

`camera-recording.test.ts` walks every reachable state breadth-first, checks these rules, and requires the search to notice each one broken. `scripts/interactions.mjs` records past the time, sees the warning and keeps the move in Chromium.
