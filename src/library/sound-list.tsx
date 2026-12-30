import { Pause, Play, Plus, Sparkles } from "lucide-react"
import { IconButton } from "../controls/button.tsx"

export type Sound = { id: string; name: string; length: string }
export type SoundListProps = { sounds: readonly Sound[]; find?: string; hearing?: string | null; onHear: (id: string | null) => void; onAdd: (id: string) => void; onMake?: (name: string) => void }

export function SoundList({ sounds, find = "", hearing, onHear, onAdd, onMake }: SoundListProps) {
  const words = find.trim().toLowerCase()
  const found = sounds.filter(({ name }) => name.toLowerCase().includes(words))
  const asked = words && !found.some(({ name }) => name.toLowerCase() === words) ? find.trim() : null
  return (
    <ul className="cr-sounds body" aria-label="Sounds">
      {found.map(({ id, name, length }) => (
        <li key={id} data-on={hearing === id || undefined}>
          <button type="button" aria-label={hearing === id ? `Stop ${name}` : `Hear ${name}`} onClick={() => onHear(hearing === id ? null : id)}>
            {hearing === id ? <Pause aria-hidden /> : <Play aria-hidden />}
            <span>{name}</span>
            <span className="cr-sound-length small">{length}</span>
          </button>
          <IconButton name={`Add ${name}`} onClick={() => onAdd(id)}><Plus aria-hidden /></IconButton>
        </li>
      ))}
      {asked && onMake && <li><button type="button" onClick={() => onMake(asked)}><Sparkles aria-hidden /><span>Make “{asked}”</span></button></li>}
    </ul>
  )
}
