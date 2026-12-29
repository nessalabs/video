import { clsx } from "clsx"
import type { ButtonHTMLAttributes, ReactNode, Ref } from "react"
import { Tooltip } from "./tooltip.tsx"

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  look?: "main" | "quiet" | "bare"
  size?: "normal" | "large"
  icon?: ReactNode
  ref?: Ref<HTMLButtonElement>
}

export function Button({ look = "quiet", size = "normal", icon, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button type={type} className={clsx("cr-button label", className)} data-look={look} data-size={size} {...rest}>
      {icon}
      {children}
    </button>
  )
}

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  name: string
  keys?: string
  on?: boolean
  look?: "bare" | "quiet" | "main"
  ref?: Ref<HTMLButtonElement>
}

export function IconButton({ name, keys, on, look = "bare", className, type = "button", ...rest }: IconButtonProps) {
  return (
    <Tooltip text={name} keys={keys}>
      <button type={type} aria-label={name} aria-pressed={on} className={clsx("cr-button cr-icon-button", className)} data-look={look} data-on={on || undefined} {...rest} />
    </Tooltip>
  )
}
