---
id: video
title: Video
kind: system
status: mixed
summary: The editor's interface and the library it is made of.
parent: null
sourceRevision: "0e00f7e1e48caed27f0d06d8ce31fad9d44dad6e"
sources:
  - src/index.ts
  - workshop/editor/editor.tsx
diagramLinks: {}
---

# Video

The library in `src` draws the parts and reports what a person did. It keeps no project. The editor in `workshop/editor` owns the project, its history and the playhead, and passes them down.

```mermaid
flowchart LR
  Person --> Parts[Library parts]
  Parts -->|one finished change| Project[Project and history]
  Project -->|revision, tracks, clips| Parts
  Clock -->|frame| Parts
  Parts -->|seek| Clock
```

The parts, the timeline rules and the history are implemented. Making shots, the assistant's replies and export are pretended in the workshop.

- [Drag a clip](drag-a-clip.md)
