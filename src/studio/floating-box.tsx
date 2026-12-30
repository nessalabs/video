import { ChevronRight, PenLine } from "lucide-react"
import { useLayoutEffect, useRef, type ReactNode } from "react"
import { IconButton } from "../controls/button.tsx"

export type FloatingBoxProps = { name: string; tucked: boolean; onTuck: (tucked: boolean) => void; icon?: ReactNode; children: ReactNode }

export function FloatingBox({ name, tucked, onTuck, icon = <PenLine aria-hidden />, children }: FloatingBoxProps) {
  const box = useRef<HTMLDivElement>(null)
  const before = useRef(tucked)
  useLayoutEffect(() => {
    if (before.current === tucked) return
    before.current = tucked
    box.current?.querySelector<HTMLElement>(tucked ? "button" : "textarea, input")?.focus()
  }, [tucked])
  return (
    <div className="cr-floating" ref={box} data-tucked={tucked || undefined}>
      {tucked ? (
        <IconButton className="cr-floating-open" name={name} onClick={() => onTuck(false)}>{icon}</IconButton>
      ) : (
        <div className="cr-floating-box">
          {children}
          <IconButton name="Tuck away" onClick={() => onTuck(true)}><ChevronRight aria-hidden /></IconButton>
        </div>
      )}
    </div>
  )
}
