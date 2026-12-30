import { Plus } from "lucide-react"
import { useState, type DragEvent, type ReactNode } from "react"
import { IconButton } from "../controls/button.tsx"

export type SideItem = { id: string; name: string; icon?: ReactNode; value?: string }
export type SideGroup = { name?: string; items: readonly SideItem[]; add?: { name: string; onAdd: () => void }; onMove?: (id: string, before: string | null) => void; act?: { name: string; icon: ReactNode; onAct: (id: string) => void } }
export type SideListProps = { label: string; groups: readonly SideGroup[]; current: string | null; marked?: string | null; onPick: (id: string, inNewTab: boolean) => void }

export function SideList({ label, groups, current, marked, onPick }: SideListProps) {
  const [held, setHeld] = useState<string | null>(null)
  const [spot, setSpot] = useState<{ id: string; after: boolean } | null>(null)
  const next = ({ items }: SideGroup, id: string, by: number) => items[items.findIndex((one) => one.id === id) + by]?.id ?? null
  const above = (event: DragEvent<HTMLElement>) => {
    const { top, height } = event.currentTarget.getBoundingClientRect()
    return event.clientY > top + height / 2
  }
  return (
    <nav className="cr-side" aria-label={label}>
      {groups.map((group, i) => (
        <div key={group.name ?? i} className="cr-side-group">
          {group.name && <h3 className="small">{group.name}{group.add && <IconButton name={group.add.name} onClick={group.add.onAdd}><Plus aria-hidden /></IconButton>}</h3>}
          {group.items.map((item) => (
            <div
              key={item.id}
              className="cr-side-row"
              data-held={held === item.id || undefined}
              data-drop={spot?.id === item.id ? (spot.after ? "after" : "before") : undefined}
              draggable={!!group.onMove}
              onDragStart={(event) => (setHeld(item.id), event.dataTransfer.setData("text/x-place", item.id), (event.dataTransfer.effectAllowed = "move"))}
              onDragEnd={() => (setHeld(null), setSpot(null))}
              onDragOver={(event) => {
                if (!held || !group.onMove || !group.items.some(({ id }) => id === held)) return
                event.preventDefault()
                const after = above(event)
                if (spot?.id !== item.id || spot.after !== after) setSpot({ id: item.id, after })
              }}
              onDrop={(event) => {
                if (!held || !group.onMove) return
                event.preventDefault()
                const before = above(event) ? next(group, item.id, 1) : item.id
                if (before !== held && before !== next(group, held, 1)) group.onMove(held, before)
                setHeld(null)
                setSpot(null)
              }}
            >
              <button
                type="button"
                className="cr-side-item body"
                aria-current={item.id === current ? "page" : item.id === marked ? "true" : undefined}
                aria-keyshortcuts={group.onMove ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
                onClick={(event) => onPick(item.id, event.metaKey || event.ctrlKey)}
                onKeyDown={(event) => {
                  const by = event.altKey && group.onMove ? { ArrowUp: -1, ArrowDown: 2 }[event.key] : undefined
                  if (!by) return
                  event.preventDefault()
                  if (by < 0 ? next(group, item.id, -1) : next(group, item.id, 1)) group.onMove!(item.id, next(group, item.id, by))
                }}
              >
                {item.icon}
                <span>{item.name}</span>
                {item.value && <span className="cr-side-value small">{item.value}</span>}
              </button>
              {group.act && <IconButton name={`${group.act.name} ${item.name}`} onClick={() => group.act!.onAct(item.id)}>{group.act.icon}</IconButton>}
            </div>
          ))}
        </div>
      ))}
    </nav>
  )
}
