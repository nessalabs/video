---
id: video
title: Video
kind: system
status: mixed
summary: The editor's interface and the library it is made of.
parent: null
sourceRevision: "c387e604d439fb72b837b7c565e5146cff968468"
sources:
  - src/index.ts
  - workshop/studio/studio.tsx
  - workshop/studio/store.ts
diagramLinks: {}
---

# Video

The library in `src` draws the parts and reports what a person did. It keeps no project. The studio in `workshop/studio` owns the show, its history and the playhead, and passes them down. `workshop/stage` draws a shot in 3D from its description.

```mermaid
flowchart LR
  Person --> Parts[Library parts]
  Parts -->|one finished change| Project[Show and history]
  Project -->|revision, tracks, clips| Parts
  Project -->|a shot| Stage[3D stage]
  Clock -->|frame| Parts
  Clock -->|frame| Stage
  Parts -->|seek| Clock
```

The parts, the timeline rules and the history are implemented. The agents' replies, the video service and export are pretended in the workshop.

- [Drag a clip](drag-a-clip.md)
- [A shot's life](shot-life.md)
- [Record a camera move](record-a-camera-move.md)
- [Tabs and places](tabs-and-places.md)
- [A box that tucks itself away](tuck-away.md)
- [Write in lines](write-in-lines.md)
- [Write on a page](write-on-a-page.md)
- [Ask on the page](ask-on-the-page.md)
