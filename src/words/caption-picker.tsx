import { Fragment, type CSSProperties } from "react"

export type CaptionLook = { id: string; name: string; fill: string; ground: string | null; weight: number; size: number; place: "low" | "middle"; current?: string }

export const captionLooks: readonly CaptionLook[] = [
  { id: "plain", name: "Plain", fill: "#ffffff", ground: null, weight: 500, size: 5.2, place: "low" },
  { id: "boxed", name: "Boxed", fill: "#ffffff", ground: "#000000b8", weight: 500, size: 4.8, place: "low" },
  { id: "paper", name: "Paper", fill: "#171717", ground: "#ffffff", weight: 600, size: 4.8, place: "low" },
  { id: "spoken", name: "Word by word", fill: "#ffffff", ground: null, weight: 700, size: 7.4, place: "middle", current: "#ffe14d" },
]

export type CaptionProps = { look: CaptionLook; words: readonly string[]; current?: number }

export function Caption({ look, words, current }: CaptionProps) {
  return (
    <span className="cr-caption" data-look={look.id} data-place={look.place} data-bare={!look.ground || undefined} style={{ "--caption-size": `${look.size}cqw`, color: look.fill, fontWeight: look.weight } as CSSProperties}>
      <span style={{ background: look.ground ?? undefined }}>
        {words.map((word, i) => <Fragment key={i}>{i > 0 && " "}<span style={i === current && look.current ? { color: look.current } : undefined}>{word}</span></Fragment>)}
      </span>
    </span>
  )
}

export type CaptionPickerProps = { value: string; onChange: (id: string) => void; looks?: readonly CaptionLook[]; words: readonly string[]; picture: string }

export function CaptionPicker({ value, onChange, looks = captionLooks, words, picture }: CaptionPickerProps) {
  return (
    <div className="cr-captions" role="radiogroup" aria-label="Caption style">
      {looks.map((look) => (
        <label key={look.id}>
          <input type="radio" name="caption" value={look.id} checked={look.id === value} onChange={() => onChange(look.id)} />
          <span className="cr-caption-sample" style={{ backgroundImage: `url("${picture}")` }}><Caption look={look} words={words} current={1} /></span>
          <span className="small">{look.name}</span>
        </label>
      ))}
    </div>
  )
}
