import { Check, ChevronDown } from "lucide-react"
import { ContextMenu as Context, DropdownMenu as Drop, Select as Picker } from "radix-ui"
import type { ReactNode } from "react"
import { Keys } from "./keys.tsx"

export type MenuItem = { name: string; keys?: string; icon?: ReactNode; disabled?: boolean; onSelect?: () => void } | "divider"

export type MenuProps = { items: readonly MenuItem[]; children: ReactNode; on?: "click" | "right-click"; align?: "start" | "center" | "end"; open?: boolean }

export function Menu({ items, children, on = "click", align = "start", open }: MenuProps) {
  const Kit = on === "click" ? Drop : (Context as unknown as typeof Drop)
  const root = on === "click" ? { modal: false, open } : { modal: false }
  const placed = on === "click" ? { align, sideOffset: 4 } : {}
  return (
    <Kit.Root {...root}>
      <Kit.Trigger asChild>{children}</Kit.Trigger>
      <Kit.Portal>
        <Kit.Content className="cr-float cr-menu body" collisionPadding={8} {...placed}>
          {items.map((item, i) =>
            item === "divider" ? (
              <Kit.Separator key={i} className="cr-menu-divider" />
            ) : (
              <Kit.Item key={item.name} className="cr-menu-item" disabled={item.disabled} onSelect={item.onSelect}>
                {item.icon}
                <span>{item.name}</span>
                {item.keys && <Keys keys={item.keys} />}
              </Kit.Item>
            ),
          )}
        </Kit.Content>
      </Kit.Portal>
    </Kit.Root>
  )
}

export type SelectOption = { value: string; name: string; note?: string; disabled?: boolean }

export type SelectProps = {
  label: string
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  look?: "field" | "bare"
  disabled?: boolean
}

export function Select({ label, value, options, onChange, look = "field", disabled }: SelectProps) {
  return (
    <Picker.Root value={value} onValueChange={onChange} disabled={disabled}>
      <Picker.Trigger className="cr-select body" aria-label={label} data-look={look}>
        <Picker.Value>{options.find((option) => option.value === value)?.name}</Picker.Value>
        <ChevronDown aria-hidden />
      </Picker.Trigger>
      <Picker.Portal>
        <Picker.Content className="cr-float cr-menu body" position="popper" sideOffset={4} collisionPadding={8}>
          <Picker.Viewport>
            {options.map((option) => (
              <Picker.Item key={option.value} value={option.value} disabled={option.disabled} className="cr-menu-item cr-option">
                <Picker.ItemText>{option.name}</Picker.ItemText>
                {option.note && <span className="cr-note small">{option.note}</span>}
                <Picker.ItemIndicator className="cr-option-check"><Check aria-hidden /></Picker.ItemIndicator>
              </Picker.Item>
            ))}
          </Picker.Viewport>
        </Picker.Content>
      </Picker.Portal>
    </Picker.Root>
  )
}
