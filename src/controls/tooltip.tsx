import { Tooltip as Primitive } from "radix-ui"
import type { ReactNode } from "react"
import { Keys } from "./keys.tsx"

export type TooltipProps = { text: string; keys?: string; side?: "top" | "bottom" | "left" | "right"; open?: boolean; children: ReactNode }

export const Tips = ({ children }: { children: ReactNode }) => <Primitive.Provider delayDuration={500} skipDelayDuration={300} disableHoverableContent>{children}</Primitive.Provider>

export function Tooltip({ text, keys, side = "bottom", open, children }: TooltipProps) {
  return (
    <Tips>
      <Primitive.Root open={open}>
        <Primitive.Trigger asChild>{children}</Primitive.Trigger>
        <Primitive.Portal>
          <Primitive.Content className="cr-tooltip small" side={side} sideOffset={6} collisionPadding={8}>
            {text}
            {keys && <Keys keys={keys} />}
          </Primitive.Content>
        </Primitive.Portal>
      </Primitive.Root>
    </Tips>
  )
}
