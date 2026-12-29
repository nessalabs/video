import { Tabs as Primitive } from "radix-ui"
import type { ReactNode } from "react"

export type TabsProps = { label: string; value: string; onChange: (value: string) => void; tabs: readonly { value: string; name: string; panel: ReactNode }[] }

export function Tabs({ label, value, onChange, tabs }: TabsProps) {
  return (
    <Primitive.Root className="cr-tabs" value={value} onValueChange={onChange}>
      <Primitive.List className="cr-tab-list" aria-label={label}>
        {tabs.map((tab) => <Primitive.Trigger key={tab.value} className="cr-tab label" value={tab.value}>{tab.name}</Primitive.Trigger>)}
      </Primitive.List>
      {tabs.map((tab) => <Primitive.Content key={tab.value} className="cr-tab-panel" value={tab.value}>{tab.panel}</Primitive.Content>)}
    </Primitive.Root>
  )
}
