import { Button } from "../controls/button.tsx"

export type RecordButtonProps = { recording: boolean; length: string; budget: string; part: number; over?: boolean; onStart: () => void; onEnd: () => void; disabled?: boolean }

export function RecordButton({ recording, length, budget, part, over, onStart, onEnd, disabled }: RecordButtonProps) {
  return (
    <div className="cr-record" data-recording={recording || undefined} data-over={over || undefined}>
      <Button look={recording ? "main" : "quiet"} className="cr-record-button" disabled={disabled} aria-label={recording ? "End recording" : "Record camera movement"} onClick={recording ? onEnd : onStart} icon={<span className="cr-record-mark" aria-hidden />}>
        {recording ? "End" : "Record movement"}
      </Button>
      <span className="cr-record-time small" role="timer" aria-live="off">{recording ? `${length} of ${budget}` : budget}</span>
      {recording && <span className="cr-record-bar" aria-hidden><span style={{ transform: `scaleX(${Math.min(1, part)})` }} /></span>}
    </div>
  )
}
