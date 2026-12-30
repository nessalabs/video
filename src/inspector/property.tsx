import { ChevronDown, Diamond, RotateCcw } from "lucide-react"
import { useId, useState, type ReactNode } from "react"
import { IconButton } from "../controls/button.tsx"
import { NumberField } from "../controls/field.tsx"
import { Slider } from "../controls/slider.tsx"

export type PropertyProps = { name: string; children: ReactNode; changed?: boolean; onReset?: () => void; keyed?: boolean; onKey?: () => void }

export function Property({ name, children, changed, onReset, keyed, onKey }: PropertyProps) {
  return (
    <div className="cr-property">
      <span className="body cr-property-name">{name}</span>
      <div className="cr-property-value">{children}</div>
      <span className="cr-property-end">
        {changed && onReset && <IconButton name={`Reset ${name.toLowerCase()}`} onClick={onReset}><RotateCcw aria-hidden /></IconButton>}
        {onKey && <IconButton name={keyed ? `Remove ${name.toLowerCase()} keyframe` : `Add ${name.toLowerCase()} keyframe`} data-keyed={keyed || undefined} onClick={onKey}><Diamond aria-hidden fill={keyed ? "currentColor" : "none"} /></IconButton>}
      </span>
    </div>
  )
}

export type AmountProps = Omit<PropertyProps, "children" | "changed" | "onReset"> & { value: number; onChange: (value: number) => void; min: number; max: number; step?: number; unit?: string; normal: number; onSettled?: () => void }

export function Amount({ name, value, onChange, min, max, step, unit, normal, onSettled, ...rest }: AmountProps) {
  return (
    <Property name={name} changed={value !== normal} onReset={() => onChange(normal)} {...rest}>
      <Slider label={name} value={value} onChange={onChange} min={min} max={max} step={step} origin={min < 0 ? 0 : min} onSettled={onSettled} say={(n) => `${n}${unit === "%" || unit === "°" ? unit : unit ? ` ${unit}` : ""}`} />
      <NumberField label={`${name} value`} value={value} onChange={onChange} min={min} max={max} step={step} unit={unit} onSettled={onSettled} />
    </Property>
  )
}

export type SectionProps = { name: string; children: ReactNode; startsOpen?: boolean }

export function Section({ name, children, startsOpen = true }: SectionProps) {
  const [open, setOpen] = useState(startsOpen)
  const id = useId()
  return (
    <section className="cr-section" data-open={open || undefined}>
      <h3><button type="button" className="heading" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{name}<ChevronDown aria-hidden /></button></h3>
      <div id={id} hidden={!open}>{children}</div>
    </section>
  )
}

export type ColourFieldProps = { label: string; value: string; onChange: (value: string) => void }

export function ColourField({ label, value, onChange }: ColourFieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = () => {
    const hex = draft?.trim().replace(/^#?/, "#").toLowerCase()
    if (hex && /^#[0-9a-f]{6}$/.test(hex)) onChange(hex)
    setDraft(null)
  }
  return (
    <span className="cr-field cr-colour">
      <input type="color" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
      <input className="body" aria-label={`${label} code`} value={draft ?? value} onChange={(event) => setDraft(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && commit()} />
    </span>
  )
}
