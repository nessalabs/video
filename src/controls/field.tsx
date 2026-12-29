import { clsx } from "clsx"
import { useRef, useState, type InputHTMLAttributes, type KeyboardEvent, type PointerEvent } from "react"

export type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string }

export const TextField = ({ label, className, ...rest }: TextFieldProps) => <input aria-label={label} className={clsx("cr-field body", className)} {...rest} />

export type NumberFieldProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  onSettled?: () => void
  disabled?: boolean
}

const places = (step: number) => (String(step).split(".")[1] ?? "").length

export function settle(value: number, { min = -Infinity, max = Infinity, step = 1 }: Pick<NumberFieldProps, "min" | "max" | "step">) {
  return Number(Math.min(max, Math.max(min, Math.round(value / step) * step)).toFixed(places(step)))
}

export function NumberField({ label, value, onChange, min, max, step = 1, unit, onSettled, disabled }: NumberFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const drag = useRef<{ x: number; from: number; moved: boolean } | null>(null)
  const set = (next: number) => onChange(settle(next, { min, max, step }))
  const commit = () => {
    const read = Number(draft?.replace(",", "."))
    if (draft?.trim() && Number.isFinite(read)) {
      set(read)
      onSettled?.()
    }
    setDraft(null)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") commit()
    if (event.key === "Escape") setDraft(null)
    const by = event.key === "ArrowUp" ? 1 : event.key === "ArrowDown" ? -1 : 0
    if (!by) return
    event.preventDefault()
    setDraft(null)
    set(value + by * step * (event.shiftKey ? 10 : 1))
  }
  const onPointerDown = (event: PointerEvent<HTMLInputElement>) => {
    if (disabled || event.button !== 0 || document.activeElement === event.currentTarget) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, from: value, moved: false }
  }
  const onPointerMove = (event: PointerEvent<HTMLInputElement>) => {
    const held = drag.current
    if (!held) return
    const by = event.clientX - held.x
    if (Math.abs(by) > 2) held.moved = true
    if (held.moved) set(held.from + Math.round(by / 2) * step * (event.shiftKey ? 10 : 1))
  }
  const onPointerUp = (event: PointerEvent<HTMLInputElement>) => {
    const held = drag.current
    drag.current = null
    if (held?.moved) onSettled?.()
    if (!held || held.moved) return
    event.currentTarget.focus()
    event.currentTarget.select()
  }
  return (
    <span className="cr-field cr-number" data-disabled={disabled || undefined}>
      <input
        role="spinbutton"
        inputMode="decimal"
        className="body"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuetext={unit ? `${value} ${unit}` : undefined}
        disabled={disabled}
        value={draft ?? value.toFixed(places(step))}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
      />
      {unit && <span className="cr-unit small" aria-hidden>{unit}</span>}
    </span>
  )
}
