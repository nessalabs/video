import { Pause, Play, Plus, RotateCcw } from "lucide-react"
import type { ReactNode } from "react"
import { Button, IconButton } from "../controls/button.tsx"
import { MediaFace } from "./media-face.tsx"

export type TakeProps = {
  name: string
  detail: string
  state: "waiting" | "making" | "ready" | "failed"
  progress?: number
  problem?: string
  poster?: string
  peaks?: readonly number[]
  playing?: boolean
  onPlay?: () => void
  onAdd?: () => void
  onRetry?: () => void
  onStop?: () => void
}

const said = (state: TakeProps["state"], progress: number) => (state === "waiting" ? "Waiting" : `Making, ${Math.round(progress * 100)}%`)

export function Take({ name, detail, state, progress = 0, problem, poster, peaks, playing, onPlay, onAdd, onRetry, onStop }: TakeProps) {
  let end: ReactNode = null
  if (state === "ready") end = <Button icon={<Plus aria-hidden />} onClick={onAdd}>Add</Button>
  else if (state === "failed") end = <Button icon={<RotateCcw aria-hidden />} onClick={onRetry}>Try again</Button>
  else if (onStop) end = <Button look="bare" onClick={onStop}>Stop</Button>
  return (
    <article className="cr-take" data-state={state} aria-label={name}>
      <span className="cr-take-face">
        <MediaFace poster={state === "ready" ? poster : undefined} peaks={state === "ready" ? peaks : undefined} />
        {state === "ready" && onPlay && <IconButton name={playing ? "Pause" : "Play"} look="main" onClick={onPlay}>{playing ? <Pause aria-hidden fill="currentColor" stroke="none" /> : <Play aria-hidden fill="currentColor" stroke="none" />}</IconButton>}
        {state === "making" && <span className="cr-take-progress" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}><span style={{ transform: `scaleX(${progress})` }} /></span>}
      </span>
      <span className="cr-take-words">
        <span className="body">{name}</span>
        <span className="small" data-problem={state === "failed" || undefined}>{state === "ready" ? detail : state === "failed" ? problem : said(state, progress)}</span>
      </span>
      {end}
    </article>
  )
}
