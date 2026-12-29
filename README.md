# Video

The interface of a studio for making series with agents, and the component library it is made of. Agents draft whole episodes in 3D; people direct them by talking, and finish by hand.

```sh
pnpm install
pnpm workshop
```

Open `http://127.0.0.1:4310` for the studio, and `#components` for the library with live examples and their code.

## Use a component

```tsx
import { Slider, Timeline } from "@nessalabs/video-ui"
import "@nessalabs/video-ui/styles.css"
```

Wrap the app in an element with the class `cr-root`. The theme follows the system; set `data-theme="dark"` or `"light"` on `<html>` to choose one.

## Where things are

| Folder | Holds |
| --- | --- |
| `src/theme` | `tokens.json`, the one source for colour, type, spacing and motion |
| `src/controls` | buttons, sliders, fields, menus, tabs, dialogs, tooltips |
| `src/playback` | viewer, scrubber, transport, timecode, level meter |
| `src/timeline` | timeline, clips, ruler, tracks, keyframes; `model/` is pure and has no React |
| `src/library`, `src/making`, `src/agent`, `src/words`, `src/inspector`, `src/export` | one part of the editor each |
| `src/studio` | tabs, lists, chat, camera map and the other parts of the studio; `model/` is pure and has no React |
| `workshop/studio` | the studio, with a sample series |
| `workshop/stage` | draws a shot in 3D from its description |
| `workshop/editor` | a test page for the timeline and the panels, at `#bench` |
| `workshop/examples`, `workshop/gallery` | the components page |

## Check a change

```sh
pnpm check
pnpm interactions
```

`pnpm check` runs types, model tests, colour contrast and the build. `pnpm interactions` uses every control in a real browser; add words to run only the checks that contain them, as in `node scripts/interactions.mjs slider`.

How a shot becomes a video, a camera move is recorded, tabs carry their place and a clip is dragged is in [docs/state](docs/state/README.md).

## What is a sample

The series, its people and its sounds are made here, in code. The agents understand a small set of words, the video service only waits and then finishes the picture, and export writes no file: no model is called. The footage on the test page is made by `scripts/footage.mjs`.

Geist is under the [SIL Open Font License](fonts/OFL.txt).
