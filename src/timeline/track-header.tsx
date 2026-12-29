import { Captions, Eye, EyeOff, Film, Lock, LockOpen, Mic, Music, Volume2, VolumeX } from "lucide-react"
import { IconButton } from "../controls/button.tsx"
import type { Kind } from "./model/clips.ts"

const icons = { picture: Film, voice: Mic, music: Music, words: Captions } satisfies Record<Kind, unknown>

export type TrackHeaderProps = { name: string; kind: Kind; height: number; off?: boolean; locked?: boolean; compact?: boolean; onOff?: (off: boolean) => void; onLock?: (locked: boolean) => void }

export function TrackHeader({ name, kind, height, off, locked, compact, onOff, onLock }: TrackHeaderProps) {
  const Icon = icons[kind]
  const heard = kind === "voice" || kind === "music"
  const [On, Off] = heard ? [Volume2, VolumeX] : [Eye, EyeOff]
  const words = heard ? ["Mute", "Unmute"] : ["Hide", "Show"]
  return (
    <div className="cr-track-header" data-off={off || undefined} data-compact={compact || undefined} style={{ height }}>
      {!(compact && onOff) && <Icon aria-hidden />}
      {!compact && <span className="label">{name}</span>}
      {onLock && !compact && <IconButton name={`${locked ? "Unlock" : "Lock"} ${name}`} data-rest={!locked || undefined} onClick={() => onLock(!locked)}>{locked ? <Lock aria-hidden /> : <LockOpen aria-hidden />}</IconButton>}
      {onOff && <IconButton name={`${words[off ? 1 : 0]} ${name}`} data-rest={(!off && !compact) || undefined} onClick={() => onOff(!off)}>{off ? <Off aria-hidden /> : <On aria-hidden />}</IconButton>}
    </div>
  )
}
