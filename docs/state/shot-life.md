---
id: shot-life
title: A shot's life
kind: statechart
status: implemented
summary: How a drafted shot becomes a finished video, and when that video is old.
parent: video
sourceRevision: "4ad576f6131098ee32ae2625cddcc65ad2258d45"
sources:
  - src/studio/model/shot-life.ts
  - src/studio/model/shot-life.test.ts
  - workshop/studio/store.ts
  - workshop/studio/finish.tsx
diagramLinks: {}
---

# A shot's life

A shot is a draft drawn in code. A person says it is okay, and only then is a video made from it, because videos cost money. `step(life, event)` in `shot-life.ts` is the only owner of that.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Okay: okay
  Okay --> Draft: take back, or the shot changed
  Okay --> Making: make
  Making --> Video: done
  Making --> Okay: cancelled
  Making --> Failed: refused, failed or outcome unknown
  Failed --> Making: make
  Video --> Old: the shot or an asset changed
  Old --> Making: okay, then make
```

- Every change gives the shot a new revision. An okay, a job, a video and a failure each remember the revision they were for, so none of them can speak for a later one.
- A video is made only from a shot that is okay, and one job runs at a time.
- A report from a job that is no longer the shot's job is ignored.
- A change while a video is being made does not stop the job. The video is kept when it arrives, and is already old.
- When an asset changes, a shot that was okay stays okay, and its video becomes old. A person picks which videos to make again.
- Undo puts the picture back and never throws away a video that was paid for.

A scene shows the least finished stage of its shots.

## Verification

`shot-life.test.ts` walks every reachable state breadth-first and checks these rules in each. It also breaks the machine on purpose, one rule at a time, and requires the search to notice. `scripts/interactions.mjs` makes, stops, makes again and outdates a video in Chromium. The video service is pretended.
