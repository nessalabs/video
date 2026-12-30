import { useState } from "react"
import { rates, Timeline } from "../../src/index.ts"
import { project } from "../editor/sample.ts"
import { placed } from "../editor/store.ts"

export default () => {
  const [now, setNow] = useState(project)
  const [selected, setSelected] = useState<readonly string[]>([])
  const [playhead, setPlayhead] = useState(168)
  const [zoom, setZoom] = useState(1.4)
  return (
    <Timeline
      revision={now.revision}
      tracks={now.tracks}
      clips={now.clips}
      rate={rates["24"]}
      length={700}
      playhead={playhead}
      pixelsPerFrame={zoom}
      selected={selected}
      onSeek={setPlayhead}
      onSelect={setSelected}
      onZoom={(to) => setZoom(Math.min(24, Math.max(0.4, to)))}
      onChange={(clip) => setNow({ ...placed(now, clip), revision: now.revision + 1 })}
      onTrack={(id, set) => setNow({ ...now, revision: now.revision + 1, tracks: now.tracks.map((track) => (track.id === id ? { ...track, ...set } : track)) })}
    />
  )
}
