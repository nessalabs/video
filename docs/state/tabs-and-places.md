---
id: tabs-and-places
title: Tabs and places
kind: statechart
status: implemented
summary: What each tab shows, which season and episode it carries along, and the way back.
parent: video
sourceRevision: "c387e604d439fb72b837b7c565e5146cff968468"
sources:
  - src/studio/model/places.ts
  - src/studio/model/places.test.ts
  - src/studio/model/room.ts
  - src/studio/model/room.test.ts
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

## Back and forward

Each tab remembers up to 50 places on both sides of the one it shows.

```mermaid
stateDiagram-v2
  [*] --> Here
  Here --> Here: go, forgetting what was ahead
  Here --> Before: back
  Before --> Here: forward
  Before --> Before: back again
  Before --> Here: go, forgetting what was ahead
```

- One move is one step back, however many of its season, episode and section changed.
- A new tab starts with nowhere to go back to. Changing tabs is not a step.
- A place whose season or episode is gone is shown as the nearest one that exists, and passed over when that is what already shows.
- The page returns to where it was scrolled.

## What fits beside a page

`arrange(room, wanted)` in `room.ts` decides which panels show. A panel never covers part of a page: it stands beside it while the page keeps 400 pixels, or takes its place.

```mermaid
stateDiagram-v2
  Everything --> NoSections: too narrow
  NoSections --> OnePanel: still too narrow
  OnePanel --> InItsPlace: no room beside the page
  InItsPlace --> OnePanel: wider
  OnePanel --> NoSections: wider
  NoSections --> Everything: wider
```

- The sidebar runs the full height beside the tabs, so opening it moves them right. A script's scenes belong to the page and stand inside it, and go first when there is no room.
- The sections of a character, an asset or a season are tabs above the page. They stay there while it scrolls, with the sidebar open or not.
- When the sidebar and the agent cannot both stay, the one opened last is shown. Closing it brings the other back.
- Where a panel takes the page's place, picking something closes it.

## Verification

`places.test.ts` walks every arrangement of up to three tabs breadth-first, checks these rules, and requires the search to notice each one broken. It also takes every walk of six steps and compares back and forward with a plain list of what was seen. `room.test.ts` does the same for every width from 280 to 1600 pixels. `scripts/interactions.mjs` opens tabs, changes season and episode, and comes back in Chromium.
