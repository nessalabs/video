import { Plus } from "lucide-react"
import type { ReactNode } from "react"
import { Button } from "../controls/button.tsx"
import { Menu, type MenuItem } from "../controls/menu.tsx"

export type ListedShot = { id: string; label: string; name: string; value?: ReactNode }
export type ListedScene = { id: string; number: number; name: string; value?: ReactNode; shots: readonly ListedShot[] }
export type SceneListProps = {
  scenes: readonly ListedScene[]
  current: string | null
  onPick: (shot: string) => void
  onOpen: (scene: string, shot?: string) => void
  onHover?: (over: { scene: string; shot: string | null } | null) => void
  menuFor?: (shot: string) => readonly MenuItem[]
  onAdd?: () => void
}

export function SceneList({ scenes, current, onPick, onOpen, onHover, menuFor, onAdd }: SceneListProps) {
  const over = (scene: string, shot: string | null) => ({ onPointerEnter: () => onHover?.({ scene, shot }), onFocus: () => onHover?.({ scene, shot }), onBlur: () => onHover?.(null) })
  return (
    <div className="cr-scenes body" role="group" aria-label="Scenes" onPointerLeave={() => onHover?.(null)}>
      {scenes.map((scene) => (
        <section key={scene.id} data-current={scene.shots.some(({ id }) => id === current) || undefined}>
          <button type="button" className="cr-scene label" onClick={() => onOpen(scene.id)} {...over(scene.id, null)}>
            <span className="cr-scene-number">{scene.number}</span>
            <span className="cr-scene-name">{scene.name}</span>
            <span className="cr-scene-value small">{scene.value}</span>
          </button>
          {scene.shots.map((shot) => {
            const row = (
              <button key={shot.id} type="button" className="cr-shot" aria-current={shot.id === current || undefined} onClick={() => onPick(shot.id)} onDoubleClick={() => onOpen(scene.id, shot.id)} {...over(scene.id, shot.id)}>
                <span className="cr-scene-number small">{shot.label}</span>
                <span className="cr-scene-name">{shot.name}</span>
                <span className="cr-scene-value small">{shot.value}</span>
              </button>
            )
            const items = menuFor?.(shot.id)
            return items?.length ? <Menu key={shot.id} on="right-click" items={items}>{row}</Menu> : row
          })}
        </section>
      ))}
      {onAdd && <Button look="bare" icon={<Plus aria-hidden />} onClick={onAdd}>New scene</Button>}
    </div>
  )
}
