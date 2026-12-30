import { Plus, X } from "lucide-react"
import { useLayoutEffect, useRef, type ClipboardEvent, type KeyboardEvent, type TextareaHTMLAttributes } from "react"
import { Button, IconButton } from "../controls/button.tsx"
import { kept, step, written, type LinesEvent } from "./model/lines.ts"

export function walkLines(event: KeyboardEvent<HTMLElement>) {
  const field = event.target
  if (event.defaultPrevented || event.nativeEvent.isComposing || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey || !(field instanceof HTMLTextAreaElement) || !field.classList.contains("cr-writing")) return
  const by = event.key === "ArrowUp" && !field.selectionEnd ? -1 : event.key === "ArrowDown" && field.selectionStart === field.value.length ? 1 : 0
  if (!by) return
  const all = [...event.currentTarget.querySelectorAll<HTMLTextAreaElement>(".cr-writing")]
  const next = all[all.indexOf(field) + by]
  if (!next) return
  event.preventDefault()
  next.focus()
  const at = by < 0 ? next.value.length : 0
  next.setSelectionRange(at, at)
}

export type WritingProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }

export const Writing = ({ label, className = "", ...rest }: WritingProps) => <textarea className={`cr-writing ${className}`} aria-label={label} rows={1} spellCheck={false} {...rest} />

export type LineListProps = { label: string; lines: readonly string[]; onChange: (lines: readonly string[], typing: boolean) => void; onDone?: () => void; add?: string; placeholder?: string; numbered?: boolean }

export function LineList({ label, lines, onChange, onDone, add = "Add a line", placeholder, numbered }: LineListProps) {
  const list = useRef<HTMLDivElement>(null)
  const next = useRef<{ at: number; caret: number } | null>(null)
  const shown = written(lines).lines
  useLayoutEffect(() => {
    const to = next.current
    next.current = null
    const field = to && list.current?.querySelectorAll("textarea")[to.at]
    if (!field) return
    field.focus()
    field.setSelectionRange(to.caret, to.caret)
  })
  const act = (at: number, event: LinesEvent, caret = 0) => {
    const after = step({ lines: shown, at, caret }, event)
    if (event.type !== "typed") next.current = { at: after.at, caret: after.caret }
    onChange(kept(after), event.type === "typed")
  }
  const keys = (event: KeyboardEvent<HTMLTextAreaElement>, at: number) => {
    const { selectionStart: from, selectionEnd: to } = event.currentTarget
    const by = event.altKey && event.key === "ArrowUp" ? -1 : event.altKey && event.key === "ArrowDown" ? 1 : null
    if (event.nativeEvent.isComposing) return
    const move: LinesEvent | null = event.key === "Enter" && !event.shiftKey ? { type: "split", from, to } : event.key === "Backspace" && !from && !to && (at > 0 || (!shown[0] && shown.length > 1)) ? { type: "joined" } : by ? { type: "moved", by } : null
    if (!move) return
    event.preventDefault()
    act(at, move, from)
  }
  const paste = (event: ClipboardEvent<HTMLTextAreaElement>, at: number) => {
    const text = event.clipboardData.getData("text/plain")
    if (!/\S\s*\n\s*\S/.test(text)) return
    event.preventDefault()
    act(at, { type: "pasted", from: event.currentTarget.selectionStart, to: event.currentTarget.selectionEnd, text })
  }
  const remove = (at: number) => {
    const rest = shown.filter((_, i) => i !== at)
    next.current = rest.length ? { at: Math.min(at, rest.length - 1), caret: 0 } : null
    onChange(kept(written(rest)), false)
  }
  return (
    <div className="cr-lines body" role="group" aria-label={label} ref={list} data-numbered={numbered || undefined}>
      {shown.map((line, i) => (
        <div key={i} className="cr-line">
          {numbered && <span className="cr-line-number small" aria-hidden>{i + 1}</span>}
          <Writing label={`${label}, ${i + 1}`} value={line} placeholder={i ? undefined : placeholder} onChange={(event) => act(i, { type: "typed", text: event.target.value, caret: event.target.selectionStart })} onKeyDown={(event) => keys(event, i)} onPaste={(event) => paste(event, i)} onBlur={onDone} />
          {(shown.length > 1 || line) && <IconButton name="Remove" onClick={() => remove(i)}><X aria-hidden /></IconButton>}
        </div>
      ))}
      <Button look="bare" icon={<Plus aria-hidden />} onClick={() => act(0, { type: "added" })}>{add}</Button>
    </div>
  )
}
