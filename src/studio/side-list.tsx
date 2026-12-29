import type { ReactNode } from "react"

export type SideItem = { id: string; name: string; icon?: ReactNode; value?: string }
export type SideListProps = { label: string; groups: readonly { name?: string; items: readonly SideItem[] }[]; current: string | null; onPick: (id: string, inNewTab: boolean) => void }

export function SideList({ label, groups, current, onPick }: SideListProps) {
  return (
    <nav className="cr-side" aria-label={label}>
      {groups.map((group, i) => (
        <div key={group.name ?? i} className="cr-side-group">
          {group.name && <h3 className="small">{group.name}</h3>}
          {group.items.map((item) => (
            <button key={item.id} type="button" className="cr-side-item body" aria-current={item.id === current ? "page" : undefined} onClick={(event) => onPick(item.id, event.metaKey || event.ctrlKey)}>
              {item.icon}
              <span>{item.name}</span>
              {item.value && <span className="cr-side-value small">{item.value}</span>}
            </button>
          ))}
        </div>
      ))}
    </nav>
  )
}
