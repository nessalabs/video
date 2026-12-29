import { Plus, X } from "lucide-react"
import type { KeyboardEvent, ReactNode } from "react"
import { IconButton } from "../controls/button.tsx"

export type StripTab = { id: string; name: string; icon?: ReactNode }
export type TabStripProps = { label: string; tabs: readonly StripTab[]; active: string; onPick: (id: string) => void; onClose: (id: string) => void; onNew: () => void }

export function TabStrip({ label, tabs, active, onPick, onClose, onNew }: TabStripProps) {
  const keys = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0
    if (event.key === "Delete") onClose(tabs[index]!.id)
    if (!by) return
    event.preventDefault()
    const next = tabs[(index + by + tabs.length) % tabs.length]!
    onPick(next.id)
    event.currentTarget.closest(".cr-strip")?.querySelector<HTMLElement>(`[data-tab="${next.id}"]`)?.focus()
  }
  return (
    <div className="cr-strip">
      <div className="cr-strip-tabs" role="tablist" aria-label={label}>
        {tabs.map((tab, i) => (
          <div key={tab.id} className="cr-strip-tab" data-active={tab.id === active || undefined} onPointerDown={(event) => event.button === 1 && (event.preventDefault(), onClose(tab.id))}>
            <button type="button" role="tab" className="body" aria-selected={tab.id === active} tabIndex={tab.id === active ? 0 : -1} data-tab={tab.id} onClick={() => onPick(tab.id)} onKeyDown={(event) => keys(event, i)}>
              {tab.icon}
              <span>{tab.name}</span>
            </button>
            <button type="button" className="cr-strip-close" aria-label={`Close ${tab.name}`} tabIndex={-1} onClick={() => onClose(tab.id)}><X aria-hidden /></button>
          </div>
        ))}
      </div>
      <IconButton name="New tab" onClick={onNew}><Plus aria-hidden /></IconButton>
    </div>
  )
}
