import { PenLine } from "lucide-react"
import { useEffect, useLayoutEffect, useReducer, useRef, type ReactNode } from "react"
import { IconButton } from "../controls/button.tsx"
import { step, untucked } from "./model/tuck.ts"

export type FloatingBoxProps = { name: string; needed?: boolean; waits?: boolean; idle?: number; icon?: ReactNode; children: ReactNode }

const justUsed = 600

function scrollerOf(node: HTMLElement | null): HTMLElement | null {
  for (let up = node?.parentElement ?? null; up; up = up.parentElement) if (/auto|scroll/.test(getComputedStyle(up).overflowY)) return up
  return null
}

export function FloatingBox({ name, needed = false, waits = false, idle = 12000, icon = <PenLine aria-hidden />, children }: FloatingBoxProps) {
  const box = useRef<HTMLDivElement>(null)
  const used = useRef(-Infinity)
  const asked = useRef(false)
  const [now, send] = useReducer(step, needed, (needed) => ({ ...untucked, needed, waits, tucked: waits && !needed }))
  const [uses, use] = useReducer((n: number) => n + 1, 0)
  const act = () => {
    used.current = performance.now()
    use()
  }

  useEffect(() => send({ type: "needed", on: needed }), [needed])
  useEffect(() => {
    const scroller = scrollerOf(box.current)
    if (!scroller) return
    send({ type: "moved", top: scroller.scrollTop })
    const scrolled = () => send({ type: performance.now() - used.current < justUsed ? "moved" : "scrolled", top: scroller.scrollTop })
    scroller.addEventListener("scroll", scrolled, { passive: true })
    return () => scroller.removeEventListener("scroll", scrolled)
  }, [])
  useEffect(() => {
    if (now.tucked || now.needed || now.focused) return
    const timer = setTimeout(() => send({ type: "idle" }), idle)
    return () => clearTimeout(timer)
  }, [now.tucked, now.needed, now.focused, uses, idle])
  useLayoutEffect(() => {
    if (now.tucked) send({ type: "focused", on: false })
    else if (asked.current) box.current?.querySelector<HTMLElement>("textarea, input")?.focus()
    asked.current = false
  }, [now.tucked])

  return (
    <div className="cr-floating" ref={box} data-tucked={now.tucked || undefined}>
      {now.tucked ? (
        <IconButton className="cr-floating-open" name={name} onClick={() => (act(), (asked.current = true), send({ type: "opened" }))}>{icon}</IconButton>
      ) : (
        <div className="cr-floating-box" onFocus={() => send({ type: "focused", on: true })} onBlur={() => send({ type: "focused", on: false })} onKeyDown={act} onPointerDown={act} onPointerMove={use}>{children}</div>
      )}
    </div>
  )
}
