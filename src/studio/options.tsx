import { Check, RotateCw, Scissors, X } from "lucide-react"
import type { ReactNode } from "react"
import { Button, IconButton } from "../controls/button.tsx"
import type { Option, Showing } from "./model/ask.ts"

export type OptionsProps = {
  now: Showing
  picked: number | null
  onPicked: (at: number | null) => void
  nameOf: (who: string) => ReactNode
  isAside?: (option: Option) => boolean
  onUse: (option: Option) => void
  onAside?: (option: Option) => void
  onAgain: () => void
  onClose: () => void
}

export function Options({ now, picked, onPicked, nameOf, isAside, onUse, onAside, onAgain, onClose }: OptionsProps) {
  if (now.phase === "writing") return null
  if (now.phase === "thinking") return <p className="cr-options-wait label" role="status">Thinking</p>
  return (
    <div className="cr-options" role="group" aria-label="Options" onPointerDown={(event) => event.preventDefault()} onPointerLeave={() => onPicked(null)}>
      {now.options.map((option, i) => (
        <div key={i} className="cr-option" data-on={i === picked || undefined} onPointerMove={() => i !== picked && onPicked(i)}>
          <button type="button" className="cr-option-text" onClick={() => onUse(option)}>
            {option.map(({ kind, text, who }, k) => <span key={k}>{kind === "said" && who && <b>{nameOf(who)}</b>}{text}</span>)}
          </button>
          <span className="cr-option-acts">
            <IconButton name="Put it in" onClick={() => onUse(option)}><Check aria-hidden /></IconButton>
            {onAside && <IconButton name={isAside?.(option) ? "Already set aside" : "Set aside"} disabled={isAside?.(option)} onClick={() => onAside(option)}><Scissors aria-hidden /></IconButton>}
          </span>
        </div>
      ))}
      <div className="cr-options-end">
        <Button look="bare" icon={<RotateCw aria-hidden />} onClick={onAgain}>Show others</Button>
        <Button look="bare" icon={<X aria-hidden />} onClick={onClose}>Never mind</Button>
      </div>
    </div>
  )
}
