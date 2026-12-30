import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { portrait } from "../stage/engine.ts"
import { Avatar, PersonCard, type AvatarProps } from "../../src/index.ts"
import type { Kind } from "../../src/studio/model/places.ts"
import { characterOf, firstName, scenesWith, worldOf, type Show } from "./show.ts"

export type Go = (kind: Kind, to?: { open?: string | null; section?: string | null; episode?: string; season?: string | null; inNewTab?: boolean; scene?: string; shot?: string; edit?: string }) => void
export const Around = createContext<{ show: Show; go: Go; tools: HTMLElement | null; alone: boolean; onAlone: (alone: boolean) => void; onReading: (part: string | null) => void }>({ show: null as never, go: () => {}, tools: null, alone: false, onAlone: () => {}, onReading: () => {} })

export function Face({ id, size }: { id: string; size?: AvatarProps["size"] }) {
  const { show } = useContext(Around)
  const [src, setSrc] = useState("")
  const look = show.look[id]
  const wide = size === "large"
  useEffect(() => {
    if (!look) return
    const timer = setTimeout(() => setSrc(portrait(id, worldOf(show), undefined, wide ? [480, 336] : [96, 96], { distance: wide ? 1.7 : 1.35, zoom: wide ? 58 : 78, tilt: 0 })), 10)
    return () => clearTimeout(timer)
  }, [id, look, wide])
  return <Avatar name={characterOf(show, id)?.name ?? "?"} src={src || undefined} size={size} />
}

export const lowered = (text: string) => text.replace(/^./, (letter) => letter.toLowerCase())

export function Person({ id, children, onClick }: { id: string; children?: ReactNode; onClick?: () => void }) {
  const { show, go } = useContext(Around)
  const one = characterOf(show, id)
  if (!one) return <>{children}</>
  const scenes = scenesWith(show, id).length
  return (
    <PersonCard
      name={firstName(one)}
      onOpen={(inNewTab) => go("character", { open: id, inNewTab: inNewTab || !!onClick })}
      onClick={onClick}
      card={() => (
        <>
          <Face id={id} size="large" />
          <p className="st-card-name"><b>{one.name}</b><span>{one.role}</span></p>
          {one.what && <p>{one.what}</p>}
          {one.wants && <p>Wants {lowered(one.wants)}</p>}
          <p className="st-quiet">In {scenes} {scenes === 1 ? "scene" : "scenes"}</p>
        </>
      )}
    >
      {children ?? firstName(one)}
    </PersonCard>
  )
}

export const personIn = (id: string, name: string) => <Person id={id}><Face id={id} size="small" /> {name}</Person>
export const listed = (show: Show) => show.characters.map(({ id, name, role }) => ({ id, name, note: role, picture: <Face id={id} size="small" /> }))
