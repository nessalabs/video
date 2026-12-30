export type AvatarProps = { name: string; src?: string; size?: "small" | "normal" | "large" }

export const Avatar = ({ name, src, size = "normal" }: AvatarProps) => (
  <span className="cr-avatar" data-size={size} aria-hidden>{src ? <img src={src} alt="" /> : name.slice(0, 1)}</span>
)
