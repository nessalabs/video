import { HoverCard } from "radix-ui"
import type { MouseEvent, ReactNode } from "react"

export type PersonCardProps = { name: string; card: () => ReactNode; onOpen?: (inNewTab: boolean) => void; onClick?: () => void; children?: ReactNode }

export function PersonCard({ name, card, onOpen, onClick, children }: PersonCardProps) {
  const click = (event: MouseEvent) => {
    event.stopPropagation()
    if (event.metaKey || event.ctrlKey || !onClick) onOpen?.(event.metaKey || event.ctrlKey)
    else onClick()
  }
  const Card = () => <>{card()}</>
  return (
    <HoverCard.Root openDelay={350} closeDelay={120}>
      <HoverCard.Trigger asChild><button type="button" className="cr-person" onClick={click}>{children ?? name}</button></HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content className="cr-float cr-person-card body" side="top" sideOffset={6} collisionPadding={12}><Card /></HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  )
}
