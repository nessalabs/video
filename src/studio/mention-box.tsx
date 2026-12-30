import { ArrowUp } from "lucide-react"
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react"
import { IconButton } from "../controls/button.tsx"

export type Person = { id: string; name: string; note?: string; picture?: ReactNode }
export type MentionBoxProps = { label: string; value: string; onChange: (value: string) => void; onSend: (text: string) => void; people: readonly Person[]; placeholder?: string; ref?: Ref<HTMLTextAreaElement> }

const asked = /(^|\s)@([\p{L}\p{N}]*)$/u

export function MentionBox({ label, value, onChange, onSend, people, placeholder, ref }: MentionBoxProps) {
  const box = useRef<HTMLTextAreaElement>(null)
  const listId = useId()
  const [find, setFind] = useState<string | null>(null)
  const [at, setAt] = useState(0)
  const caret = useRef<number | null>(null)
  const said = find?.toLowerCase()
  const whole = people.some(({ name }) => name.split(" ")[0]!.toLowerCase() === said)
  const found = said === undefined || whole ? [] : people.filter(({ name }) => name.toLowerCase().startsWith(said))
  const open = found.length > 0
  const picked = Math.min(at, found.length - 1)

  useLayoutEffect(() => {
    if (caret.current === null || !box.current) return
    box.current.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [value])

  const look = () => {
    const node = box.current
    if (!node) return
    const next = asked.exec(node.value.slice(0, node.selectionStart))?.[2] ?? null
    setFind(next)
    if (next !== find) setAt(0)
  }
  const take = (person: Person) => {
    const node = box.current
    if (!node) return
    const before = node.value.slice(0, node.selectionStart).replace(asked, `$1@${person.name.split(" ")[0]!.toLowerCase()} `)
    caret.current = before.length
    onChange(before + node.value.slice(node.selectionStart).replace(/^\s/, ""))
    setFind(null)
    node.focus()
  }
  const send = () => {
    if (!value.trim()) return
    onSend(value.trim())
    setFind(null)
  }
  const keys = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return
    if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault()
      setAt((picked + (event.key === "ArrowDown" ? 1 : -1) + found.length) % found.length)
    } else if (open && (event.key === "Enter" || event.key === "Tab")) {
      event.preventDefault()
      take(found[picked]!)
    } else if (open && event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      setFind(null)
    } else if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      send()
    }
  }
  return (
    <div className="cr-mention">
      {open && (
        <div className="cr-mention-list cr-float body" role="listbox" id={listId} aria-label="People">
          {found.map((person, i) => (
            <div key={person.id} role="option" id={`${listId}-${i}`} aria-selected={i === picked} className="cr-menu-item" data-highlighted={i === picked || undefined} onPointerDown={(event) => (event.preventDefault(), take(person))} onPointerMove={() => setAt(i)}>
              {person.picture}
              <span>{person.name}</span>
              {person.note && <span className="cr-note small">{person.note}</span>}
            </div>
          ))}
        </div>
      )}
      <textarea
        ref={(node) => {
          box.current = node
          if (typeof ref === "function") ref(node)
          else if (ref) ref.current = node
        }}
        className="body"
        rows={1}
        aria-label={label}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${picked}` : undefined}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onInput={look}
        onSelect={look}
        onBlur={() => setFind(null)}
        onKeyDown={keys}
      />
      <IconButton name="Send" keys="↵" look="main" disabled={!value.trim()} onClick={send}><ArrowUp aria-hidden /></IconButton>
    </div>
  )
}
