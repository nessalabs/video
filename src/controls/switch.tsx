import { Switch as Primitive } from "radix-ui"

export type SwitchProps = { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }

export const Switch = ({ label, on, onChange, disabled }: SwitchProps) => (
  <Primitive.Root className="cr-switch" aria-label={label} checked={on} onCheckedChange={onChange} disabled={disabled}>
    <Primitive.Thumb className="cr-switch-knob" />
  </Primitive.Root>
)
