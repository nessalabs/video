import { Check, CircleAlert } from "lucide-react"
import { Button } from "../controls/button.tsx"

export type ExportRowProps = {
  name: string
  state: "running" | "done" | "failed"
  progress?: number
  left?: string
  problem?: string
  onStop?: () => void
  onShow?: () => void
  onRetry?: () => void
}

export function ExportRow({ name, state, progress = 0, left, problem, onStop, onShow, onRetry }: ExportRowProps) {
  const percent = Math.round(progress * 100)
  return (
    <div className="cr-export" data-state={state}>
      {state === "done" && <Check aria-hidden />}
      {state === "failed" && <CircleAlert aria-hidden />}
      <span className="body cr-export-name">{name}</span>
      <span className="small cr-export-note">{state === "running" ? (left ?? `${percent}%`) : state === "failed" ? problem : ""}</span>
      {state === "running" && <Button look="bare" onClick={onStop}>Stop</Button>}
      {state === "done" && onShow && <Button onClick={onShow}>Show file</Button>}
      {state === "failed" && <Button onClick={onRetry}>Try again</Button>}
      {state === "running" && <span className="cr-export-bar" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ transform: `scaleX(${progress})` }} /></span>}
    </div>
  )
}
