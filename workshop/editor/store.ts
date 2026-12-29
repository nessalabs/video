import { useCallback, useReducer } from "react"
import type { ClipSpan } from "../../src/index.ts"
import { end } from "../../src/timeline/model/clips.ts"
import type { Project } from "./sample.ts"

type Entry = { project: Project; name: string; key: string | null }
export type History = { past: readonly Entry[]; now: Entry; future: readonly Entry[] }
type Action = { type: "change"; name: string; key: string | null; to: (project: Project) => Project } | { type: "settle" } | { type: "undo" } | { type: "redo" }

const limit = 200

export function step(history: History, action: Action): History {
  const { past, now, future } = history
  if (action.type === "settle") return now.key ? { ...history, now: { ...now, key: null } } : history
  if (action.type === "undo") {
    const before = past.at(-1)
    return before ? { past: past.slice(0, -1), now: { ...before, key: null, project: { ...before.project, revision: now.project.revision + 1 } }, future: [now, ...future] } : history
  }
  if (action.type === "redo") {
    const next = future[0]
    return next ? { past: [...past, now], now: { ...next, key: null, project: { ...next.project, revision: now.project.revision + 1 } }, future: future.slice(1) } : history
  }
  const project = action.to(now.project)
  if (project === now.project) return history
  const entry: Entry = { project: { ...project, revision: now.project.revision + 1 }, name: action.name, key: action.key }
  if (action.key && action.key === now.key) return { ...history, now: entry }
  return { past: [...past, now].slice(-limit), now: entry, future: [] }
}

export function useProject(first: Project) {
  const [history, send] = useReducer(step, { past: [], now: { project: first, name: "", key: null }, future: [] })
  const change = useCallback((name: string, to: (project: Project) => Project, key: string | null = null) => send({ type: "change", name, to, key }), [])
  return {
    project: history.now.project,
    last: history.past.length ? history.now.name : null,
    next: history.future[0]?.name ?? null,
    change,
    settle: useCallback(() => send({ type: "settle" }), []),
    undo: useCallback(() => send({ type: "undo" }), []),
    redo: useCallback(() => send({ type: "redo" }), []),
  }
}

export const placed = (project: Project, { id, track, start, length, sourceStart }: ClipSpan): Project => ({
  ...project,
  clips: project.clips.map((clip) => (clip.id === id ? { ...clip, track, start, length, sourceStart } : clip)),
})

export const lengthOf = (project: Project) => Math.max(0, ...project.clips.map(end))

export function onTimeline(project: Project, media: string, from: number, to: number): { from: number; to: number } | null {
  const parts = project.clips
    .filter((clip) => clip.media === media && clip.sourceStart < to && clip.sourceStart + clip.length > from)
    .map((clip) => ({ from: clip.start + Math.max(0, from - clip.sourceStart), to: clip.start + Math.min(clip.length, to - clip.sourceStart) }))
    .sort((a, b) => a.from - b.from)
  const first = parts[0]
  return first ? { from: first.from, to: first.to } : null
}
