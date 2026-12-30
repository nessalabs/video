import { Maximize2, Minus, Plus } from "lucide-react"
import { IconButton } from "../controls/button.tsx"
import { Slider } from "../controls/slider.tsx"

export type ZoomControlProps = { value: number; min: number; max: number; onChange: (pixelsPerFrame: number) => void; onFit?: () => void }

export function ZoomControl({ value, min, max, onChange, onFit }: ZoomControlProps) {
  const span = Math.log(max / min)
  const at = (Math.log(value / min) / span) * 100
  const go = (to: number) => onChange(min * Math.exp((Math.min(100, Math.max(0, to)) / 100) * span))
  return (
    <div className="cr-zoom" role="group" aria-label="Timeline zoom">
      <IconButton name="Zoom out" keys="−" onClick={() => go(at - 10)}><Minus aria-hidden /></IconButton>
      <Slider label="Timeline zoom" value={at} step={0.5} onChange={go} />
      <IconButton name="Zoom in" keys="+" onClick={() => go(at + 10)}><Plus aria-hidden /></IconButton>
      {onFit && <IconButton name="Fit everything" keys="⇧Z" onClick={onFit}><Maximize2 aria-hidden /></IconButton>}
    </div>
  )
}
