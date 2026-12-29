import { Check, Undo2, X } from "lucide-react"
import { Button, IconButton } from "../controls/button.tsx"
import { clock, type Rate } from "../timeline/model/time.ts"

export type Edit = { id: string; at: number; name: string; state: "suggested" | "kept" | "refused"; fixed?: boolean }

export type EditListProps = {
  title: string
  edits: readonly Edit[]
  rate: Rate
  current?: string | null
  onShow: (id: string) => void
  onKeep: (id: string) => void
  onRefuse: (id: string) => void
  onUndo: (id: string) => void
  onKeepAll: () => void
}

export function EditList({ title, edits, rate, current, onShow, onKeep, onRefuse, onUndo, onKeepAll }: EditListProps) {
  const open = edits.filter((edit) => edit.state === "suggested").length
  return (
    <section className="cr-edits" aria-label={title}>
      <header>
        <h3 className="heading">{title}</h3>
        {open > 0 && <Button onClick={onKeepAll}>{open === edits.length ? "Keep all" : `Keep the other ${open}`}</Button>}
      </header>
      <ul>
        {edits.map((edit) => (
          <li key={edit.id} data-state={edit.state} data-current={edit.id === current || undefined}>
            <button type="button" className="cr-edit body" aria-current={edit.id === current || undefined} onClick={() => onShow(edit.id)}>
              <span className="cr-edit-time">{clock(edit.at, rate)}</span>
              <span className="cr-edit-name">{edit.name}</span>
            </button>
            {edit.state === "suggested" ? (
              <>
                <IconButton name="Leave it out" onClick={() => onRefuse(edit.id)}><X aria-hidden /></IconButton>
                <IconButton name="Keep" onClick={() => onKeep(edit.id)}><Check aria-hidden /></IconButton>
              </>
            ) : (
              <>
                <span className="cr-edit-said small">{edit.state === "kept" ? "Kept" : "Left out"}</span>
                {!edit.fixed && <IconButton name="Undo" onClick={() => onUndo(edit.id)}><Undo2 aria-hidden /></IconButton>}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
