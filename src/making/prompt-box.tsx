import { ArrowUp, ImagePlus, Square, X } from "lucide-react"
import { useId, type KeyboardEvent } from "react"
import { IconButton } from "../controls/button.tsx"
import { Select, type SelectOption } from "../controls/menu.tsx"

export type PromptChoice = { id: string; label: string; value: string; options: readonly SelectOption[] }

export type PromptBoxProps = {
  value: string
  onChange: (value: string) => void
  onMake: () => void
  onStop?: () => void
  making?: boolean
  placeholder?: string
  choices: readonly PromptChoice[]
  onChoice: (id: string, value: string) => void
  frame?: { src: string; name: string } | null
  onFrame?: () => void
  onClearFrame?: () => void
  problem?: string
  cost?: string
}

export function PromptBox({ value, onChange, onMake, onStop, making, placeholder = "Describe a shot", choices, onChoice, frame, onFrame, onClearFrame, problem, cost }: PromptBoxProps) {
  const problemId = useId()
  const ready = value.trim().length > 0
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    if (ready && !making) onMake()
  }
  return (
    <div className="cr-prompt">
      {frame && (
        <span className="cr-prompt-frame">
          <img src={frame.src} alt={frame.name} />
          <button type="button" aria-label={`Remove ${frame.name}`} onClick={onClearFrame}><X aria-hidden /></button>
        </span>
      )}
      <textarea className="body" aria-label={placeholder} aria-invalid={!!problem} aria-describedby={problem ? problemId : undefined} rows={2} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} onKeyDown={onKeyDown} />
      {problem && <p id={problemId} className="cr-problem small">{problem}</p>}
      <div className="cr-prompt-bar">
        {onFrame && <IconButton name="Start from a picture" onClick={onFrame}><ImagePlus aria-hidden /></IconButton>}
        <div className="cr-prompt-choices">
          {choices.map((choice) => <Select key={choice.id} look="bare" label={choice.label} value={choice.value} options={choice.options} onChange={(next) => onChoice(choice.id, next)} />)}
        </div>
        {cost && <span className="cr-prompt-cost small">{cost}</span>}
        {making && onStop ? <IconButton name="Stop" look="main" onClick={onStop}><Square aria-hidden fill="currentColor" stroke="none" /></IconButton> : <IconButton name="Make" keys="↵" look="main" disabled={!ready || making} onClick={onMake}><ArrowUp aria-hidden /></IconButton>}
      </div>
    </div>
  )
}
