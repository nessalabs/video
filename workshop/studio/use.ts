import { useEffect, useLayoutEffect, useRef, useState } from "react"

export function useRoom() {
  const [box, setBox] = useState<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(1200)
  const [height, setHeight] = useState(800)
  useLayoutEffect(() => {
    if (!box) return
    if (box.clientWidth) setWidth(box.clientWidth)
    if (box.clientHeight) setHeight(box.clientHeight)
    const watcher = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      if (width) setWidth(width)
      if (height) setHeight(height)
    })
    watcher.observe(box)
    return () => watcher.disconnect()
  }, [box])
  return [setBox, width, height] as const
}

const typing = "input, textarea, select, [contenteditable], [role=menu], [role=listbox], [role=slider], [role=separator], [role=tab]"

type Keys = { frame: number; length: number; playing: boolean; seek: (frame: number) => void; setPlaying: (playing: boolean) => void; undo: () => void; redo: () => void; more: Record<string, () => void> }

export function useKeys(on: boolean, { frame, length, playing, seek, setPlaying, undo, redo, more }: Keys) {
  const act = useRef<(event: KeyboardEvent) => void>(() => {})
  act.current = (event) => {
    const target = event.target as HTMLElement
    const field = target.closest?.("input, textarea")
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z" && !field) {
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
      return
    }
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || target.closest?.(typing)) return
    if (event.key === " " && target.closest?.("button")) return
    const keys: Record<string, () => void> = {
      " ": () => setPlaying(!playing),
      k: () => setPlaying(false),
      l: () => setPlaying(true),
      j: () => seek(frame - 24),
      ArrowLeft: () => seek(frame - (event.shiftKey ? 10 : 1)),
      ArrowRight: () => seek(frame + (event.shiftKey ? 10 : 1)),
      Home: () => seek(0),
      End: () => seek(length),
      ...more,
    }
    if (!Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    keys[event.key]!()
  }
  useEffect(() => {
    if (!on) return
    const onKey = (event: KeyboardEvent) => act.current(event)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [on])
}
