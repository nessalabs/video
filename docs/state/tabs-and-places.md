---
id: tabs-and-places
title: Tabs and places
kind: statechart
status: implemented
summary: What each tab shows, and which season and episode it carries along.
parent: video
sourceRevision: "27106e57e9de96d0d5b43dc68f980e350afbf6e2"
sources:
  - src/studio/model/places.ts
  - src/studio/model/places.test.ts
  - workshop/studio/studio.tsx
diagramLinks: {}
---

# Tabs and places

A place is a kind of screen with a season, an episode, and sometimes one open thing and one of its sections. `step(desk, event, seasons)` in `places.ts` is the only owner of the tabs.

```mermaid
stateDiagram-v2
  [*] --> Inbox: new tab
  Inbox --> Seeing: go
  Seeing --> Seeing: go, season, episode or section
  Seeing --> Inbox: the last tab is closed
  state Seeing {
    [*] --> Everything
    Everything --> InSeason: season
    InSeason --> InEpisode: episode
    InEpisode --> InSeason: all episodes
    InSeason --> Everything: all seasons
  }
```

- There is always one active tab, and closing the last one leaves the inbox.
- Going somewhere keeps the season and episode, so characters seen from an episode are that episode's characters.
- An episode is always one of its season's.
- Edit and Script always have an episode. With none chosen they take the season's first, and in an empty season they show the season.
- A person or asset page always has someone or something open.

## Verification

`places.test.ts` walks every arrangement of up to three tabs breadth-first, checks these rules, and requires the search to notice each one broken. `scripts/interactions.mjs` opens tabs, changes season and episode, and comes back in Chromium.
