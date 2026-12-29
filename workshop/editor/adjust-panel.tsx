import { Amount, Property, Section, TextField, Timecode, type Rate } from "../../src/index.ts"
import { plain, type EditorClip, type Look } from "./sample.ts"

type Props = { clip: EditorClip | null; count: number; rate: Rate; onLook: (look: Partial<Look>) => void; onSettled: () => void; onName: (name: string) => void }

export function AdjustPanel({ clip, count, rate, onLook, onSettled, onName }: Props) {
  if (!clip) return <p className="ed-empty body">{count ? `${count} clips selected.` : "Select a clip to adjust it."}</p>
  const amount = (name: string, key: keyof Look, min: number, max: number, unit = "", step = 1) => <Amount name={name} value={clip.look[key]} onChange={(value) => onLook({ [key]: value })} onSettled={onSettled} min={min} max={max} unit={unit} step={step} normal={plain[key]} />
  return (
    <>
      <h2 className="heading ed-clip-name">{clip.name}</h2>
      {clip.strip && (
        <>
          <Section name="Frame">
            {amount("Size", "scale", 10, 300, "%")}
            {amount("Across", "x", -100, 100, "%")}
            {amount("Down", "y", -100, 100, "%")}
            {amount("Turn", "turn", -180, 180, "°")}
            {amount("Opacity", "opacity", 0, 100, "%")}
          </Section>
          <Section name="Colour">
            {amount("Light", "light", -100, 100)}
            {amount("Contrast", "contrast", -100, 100)}
            {amount("Colour", "colour", -100, 100)}
            {amount("Warmth", "warmth", -100, 100)}
          </Section>
        </>
      )}
      {clip.peaks && <Section name="Sound">{amount("Volume", "volume", -40, 12, "dB", 0.5)}</Section>}
      {!clip.media && (
        <Section name="Text">
          {clip.words ? <p className="body ed-said">{clip.name}</p> : <TextField label="Text" value={clip.name} onChange={(event) => onName(event.target.value)} onBlur={onSettled} />}
        </Section>
      )}
      <Section name="Time">
        <Property name="Starts"><Timecode frame={clip.start} rate={rate} /></Property>
        <Property name="Lasts"><Timecode frame={clip.length} rate={rate} /></Property>
      </Section>
    </>
  )
}
