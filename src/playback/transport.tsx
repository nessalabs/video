import { Pause, Play, Repeat, SkipBack, SkipForward, StepBack, StepForward } from "lucide-react"
import { IconButton } from "../controls/button.tsx"
import type { Rate } from "../timeline/model/time.ts"
import { Timecode } from "./timecode.tsx"

export type TransportProps = {
  frame: number
  length: number
  rate: Rate
  playing: boolean
  looping?: boolean
  onPlay: (playing: boolean) => void
  onSeek: (frame: number) => void
  onLoop?: (looping: boolean) => void
  loopKey?: string
}

export function Transport({ frame, length, rate, playing, looping, onPlay, onSeek, onLoop, loopKey }: TransportProps) {
  const go = (to: number) => onSeek(Math.min(length, Math.max(0, to)))
  return (
    <div className="cr-transport" role="group" aria-label="Playback">
      <div className="cr-transport-row">
      <Timecode frame={frame} rate={rate} onSeek={go} />
      <div className="cr-transport-buttons">
        <IconButton name="Start" keys="Home" onClick={() => go(0)}><SkipBack aria-hidden /></IconButton>
        <IconButton name="Back one frame" keys="←" onClick={() => go(frame - 1)}><StepBack aria-hidden /></IconButton>
        <IconButton name={playing ? "Pause" : "Play"} keys="Space" look="main" className="cr-play" onClick={() => onPlay(!playing)}>
          {playing ? <Pause aria-hidden fill="currentColor" stroke="none" /> : <Play aria-hidden fill="currentColor" stroke="none" />}
        </IconButton>
        <IconButton name="Forward one frame" keys="→" onClick={() => go(frame + 1)}><StepForward aria-hidden /></IconButton>
        <IconButton name="End" keys="End" onClick={() => go(length)}><SkipForward aria-hidden /></IconButton>
        {onLoop && <IconButton name="Loop" keys={loopKey} on={!!looping} onClick={() => onLoop(!looping)}><Repeat aria-hidden /></IconButton>}
      </div>
      <span className="cr-length"><Timecode frame={length} rate={rate} /></span>
      </div>
    </div>
  )
}
