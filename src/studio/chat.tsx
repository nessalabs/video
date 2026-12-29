import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { Button } from "../controls/button.tsx"
import { MentionBox, type Person } from "./mention-box.tsx"

export type ChatOption = { id: string; name: string; picture?: ReactNode; onHear?: () => void }
export type ChatMessage = { id: string; by: "you" | "agent"; text: string; options?: readonly ChatOption[]; picked?: string; undo?: "ready" | "undone"; extra?: ReactNode }
export type ChatProps = {
  label: string
  messages: readonly ChatMessage[]
  people: readonly Person[]
  onSend: (text: string) => void
  onPick?: (message: string, option: string) => void
  onUndo?: (message: string) => void
  thinking?: boolean
  placeholder?: string
  start?: string
  person?: (id: string, name: string) => ReactNode
}

function words(text: string, people: readonly Person[], person: ChatProps["person"]) {
  return text.split(/(@[\p{L}\p{N}]+)/u).map((part, i) => {
    const who = part.startsWith("@") && people.find(({ name }) => name.split(" ")[0]!.toLowerCase() === part.slice(1).toLowerCase())
    if (!who) return <Fragment key={i}>{part}</Fragment>
    const first = who.name.split(" ")[0]!
    return <Fragment key={i}>{person ? person(who.id, first) : <b>{first}</b>}</Fragment>
  })
}

export function Chat({ label, messages, people, onSend, onPick, onUndo, thinking, placeholder, start = "", person }: ChatProps) {
  const [draft, setDraft] = useState(start)
  const lastStart = useRef(start)
  const box = useRef<HTMLTextAreaElement>(null)
  const list = useRef<HTMLDivElement>(null)
  if (lastStart.current !== start) {
    lastStart.current = start
    setDraft(start)
  }
  useLayoutEffect(() => {
    if (start) box.current?.focus()
  }, [start])
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages, thinking])
  return (
    <section className="cr-chat body" aria-label={label}>
      <div className="cr-chat-list" ref={list} aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className="cr-said" data-by={message.by}>
            <p>{words(message.text, people, person)}</p>
            {message.extra}
            {message.options && (
              <div className="cr-chat-options" data-pictures={message.options.some(({ picture }) => picture) || undefined}>
                {message.options.map((option) => (
                  <button key={option.id} type="button" aria-pressed={message.picked === option.id} onPointerEnter={option.onHear} onFocus={option.onHear} onClick={() => onPick?.(message.id, option.id)}>
                    {option.picture}
                    <span className="small">{option.name}</span>
                  </button>
                ))}
              </div>
            )}
            {message.undo === "ready" && onUndo && <Button look="bare" className="cr-chat-undo" onClick={() => onUndo(message.id)}>Undo</Button>}
            {message.undo === "undone" && <span className="cr-note small">Undone</span>}
          </div>
        ))}
        {thinking && <div className="cr-said" data-by="agent" aria-label="Working"><span className="cr-thinking" /></div>}
      </div>
      <MentionBox ref={box} label={label} value={draft} onChange={setDraft} people={people} placeholder={placeholder} onSend={(text) => (setDraft(""), onSend(text))} />
    </section>
  )
}
