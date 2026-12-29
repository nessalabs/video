import { createContext, useContext, type ReactNode } from "react"
import { PersonCard } from "../../src/index.ts"
import type { Kind } from "../../src/studio/model/places.ts"
import { characterOf, firstName, scenesWith, type Show } from "./show.ts"

export type Go = (kind: Kind, to?: { open?: string | null; section?: string | null; episode?: string; season?: string | null; inNewTab?: boolean; scene?: string; shot?: string; edit?: string }) => void
export const Around = createContext<{ show: Show; go: Go }>({ show: null as never, go: () => {} })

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
          <p className="st-card-name"><b>{one.name}</b><span>{one.role}</span></p>
          <p>{one.what}</p>
          <p>Wants {one.wants[0]!.toLowerCase() + one.wants.slice(1)}</p>
          <p className="st-quiet">In {scenes} {scenes === 1 ? "scene" : "scenes"}</p>
        </>
      )}
    >
      {children ?? firstName(one)}
    </PersonCard>
  )
}

export const personIn = (id: string, name: string) => <Person id={id}>{name}</Person>
export const listed = (show: Show) => show.characters.map(({ id, name, role }) => ({ id, name, note: role }))
