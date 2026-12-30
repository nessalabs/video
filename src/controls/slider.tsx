import { Slider as Primitive } from "radix-ui"
import { useState } from "react"

export type SliderProps = {
  label: string
  value: number
  onChange: (value: number) => void
  onSettled?: (value: number) => void
  min?: number
  max?: number
  step?: number
  origin?: number
  say?: (value: number) => string
  disabled?: boolean
}

export function Slider({ label, value, onChange, onSettled, min = 0, max = 100, step = 1, origin = min, say = String, disabled }: SliderProps) {
  const [held, setHeld] = useState(false)
  const at = (n: number) => ((n - min) / (max - min)) * 100
  const [from, to] = [at(origin), at(value)].sort((a, b) => a - b) as [number, number]
  return (
    <Primitive.Root className="cr-slider" value={[value]} min={min} max={max} step={step} disabled={disabled} onPointerDown={() => setHeld(true)} onLostPointerCapture={() => setHeld(false)} onValueChange={([next]) => onChange(next!)} onValueCommit={([next]) => onSettled?.(next!)}>
      <Primitive.Track className="cr-slider-track">
        <span className="cr-slider-fill" style={{ left: `${from}%`, width: `${to - from}%` }} />
        {origin !== min && <span className="cr-slider-origin" style={{ left: `${at(origin)}%` }} />}
      </Primitive.Track>
      <Primitive.Thumb className="cr-slider-knob" aria-label={label} aria-valuetext={say(value)} data-held={held || undefined}>
        <span className="cr-slider-say small" aria-hidden>{say(value)}</span>
      </Primitive.Thumb>
    </Primitive.Root>
  )
}
