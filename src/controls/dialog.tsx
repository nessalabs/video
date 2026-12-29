import { X } from "lucide-react"
import { Dialog as Primitive } from "radix-ui"
import type { ReactNode } from "react"

export type DialogProps = { title: string; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; actions?: ReactNode; trigger?: ReactNode }

export function Dialog({ title, open, onOpenChange, children, actions, trigger }: DialogProps) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>}
      <Primitive.Portal>
        <Primitive.Overlay className="cr-shade" />
        <Primitive.Content className="cr-float cr-dialog body" aria-describedby={undefined}>
          <header>
            <Primitive.Title className="title">{title}</Primitive.Title>
            <Primitive.Close className="cr-button cr-icon-button" data-look="bare" aria-label="Close"><X aria-hidden /></Primitive.Close>
          </header>
          {children}
          {actions && <footer>{actions}</footer>}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  )
}
