# Video

The interface of a standalone video editor, and the component library it is made of.

```sh
pnpm install
pnpm workshop
```

Open `http://127.0.0.1:4310` for the editor, and `#components` for the library with live examples and their code.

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
| `workshop/editor` | the editor, with a sample film |
| `workshop/examples`, `workshop/gallery` | the components page |

## Check a change

```sh
pnpm check
pnpm interactions
```

`pnpm check` runs types, model tests, colour contrast and the build. `pnpm interactions` uses every control in a real browser; add words to run only the checks that contain them, as in `node scripts/interactions.mjs slider`.

How a clip drag works is in [docs/state](docs/state/README.md).

## What is a sample

The film, its footage and its speech are made here by `scripts/footage.mjs`. New shots, the assistant's replies and export are pretended in the workshop: no model is called and no file is written. There is no sound yet.

Geist is under the [SIL Open Font License](fonts/OFL.txt).
