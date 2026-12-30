import { X } from "lucide-react"
import { Dialog } from "radix-ui"
import type { ReactNode } from "react"
import { IconButton } from "../controls/button.tsx"

export type FocusWindowProps = { name: string; open: boolean; onClose: () => void; bar: ReactNode; actions?: ReactNode; children: ReactNode }

export function FocusWindow({ name, open, onClose, bar, actions, children }: FocusWindowProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="cr-shade" />
        <Dialog.Content className="cr-root cr-focus body" aria-describedby={undefined} onInteractOutside={(event) => (event.target as HTMLElement | null)?.closest?.(".cr-float") && event.preventDefault()} onOpenAutoFocus={(event) => (event.preventDefault(), (event.currentTarget as HTMLElement).focus())}>
          <Dialog.Title className="cr-hidden">{name}</Dialog.Title>
          <header>
            {bar}
            <span className="cr-focus-gap" />
            {actions}
            <IconButton name="Close" keys="Esc" onClick={onClose}><X aria-hidden /></IconButton>
          </header>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
