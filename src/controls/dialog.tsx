import { X } from "lucide-react"
import { Dialog as Primitive } from "radix-ui"
import type { ReactNode } from "react"
import { IconButton } from "./button.tsx"

export type DialogProps = { title: string; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; actions?: ReactNode; trigger?: ReactNode }

export function Dialog({ title, open, onOpenChange, children, actions, trigger }: DialogProps) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>}
      <Primitive.Portal>
        <Primitive.Overlay className="cr-shade" />
        <Primitive.Content className="cr-float cr-dialog body" aria-describedby={undefined} onOpenAutoFocus={(event) => (event.preventDefault(), (event.currentTarget as HTMLElement).focus())}>
          <header>
            <Primitive.Title className="title">{title}</Primitive.Title>
            <IconButton name="Close" keys="Esc" onClick={() => onOpenChange(false)}><X aria-hidden /></IconButton>
          </header>
          {children}
          {actions && <footer>{actions}</footer>}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  )
}
