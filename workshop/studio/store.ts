import { useCallback, useEffect, useRef, useState } from "react"
import { isOkay, step as live, type ShotEvent, type ShotLife } from "../../src/studio/model/shot-life.ts"
import { editShot, episodesOf, newId, startShow, type Shot, type Show } from "./show.ts"

type Entry = { name: string; show: Show; together?: string }
type History = { now: Show; past: readonly Entry[]; future: readonly Entry[] }

const shotsIn = (show: Show) => new Map(episodesOf(show).flatMap(({ scenes }) => scenes.flatMap(({ shots }) => shots)).map((one) => [one.id, one]))
const content = ({ picture, length, line }: Shot) => JSON.stringify([picture, length, line])

function lifeAfter(old: Shot, now: Shot | undefined): ShotLife {
  if (!now) return old.life
  if (content(old) === content(now) && old.life.revision === now.life.revision) return now.life
  if (!now.life.job && now.life.video === old.life.video && !old.life.job) return old.life
  return live(now.life, { type: "changed" })
}

function restored(entry: Show, now: Show): Show {
  const current = shotsIn(now)
  let next = { ...entry, revision: now.revision + 1 }
  for (const [id, shot] of shotsIn(entry)) {
    const life = lifeAfter(shot, current.get(id))
    if (life !== shot.life) next = editShot(next, id, (one) => ({ ...one, life }))
  }
  return next
}

export type Change = (name: string, edit: (show: Show) => Show, together?: string) => void

export function useShow() {
  const [{ now, past, future }, set] = useState<History>({ now: startShow, past: [], future: [] })
  const change = useCallback<Change>((name, edit, together) => {
    set((all) => {
      const next = edit(all.now)
      if (next === all.now) return all
      const last = all.past[all.past.length - 1]
      const joins = together !== undefined && last?.together === together
      return { now: { ...next, revision: all.now.revision + 1 }, past: joins ? all.past : [...all.past, { name, show: all.now, together }].slice(-80), future: [] }
    })
  }, [])
  const settle = useCallback(() => set((all) => (all.past.length ? { ...all, past: all.past.map((one, i) => (i === all.past.length - 1 ? { ...one, together: undefined } : one)) } : all)), [])
  const undo = useCallback(() => set((all) => {
    const last = all.past[all.past.length - 1]
    return last ? { now: restored(last.show, all.now), past: all.past.slice(0, -1), future: [{ name: last.name, show: all.now }, ...all.future] } : all
  }), [])
  const redo = useCallback(() => set((all) => {
    const next = all.future[0]
    return next ? { now: restored(next.show, all.now), past: [...all.past, { name: next.name, show: all.now }], future: all.future.slice(1) } : all
  }), [])
  const tell = useCallback((ids: readonly string[], event: ShotEvent | ((shot: Shot) => ShotEvent)) => {
    set((all) => ({ ...all, now: ids.reduce((show, id) => editShot(show, id, (shot) => ({ ...shot, life: live(shot.life, typeof event === "function" ? event(shot) : event) })), { ...all.now, revision: all.now.revision + 1 }) }))
  }, [])
  const make = useCallback((ids: readonly string[]) => {
    tell(ids, { type: "okay" })
    tell(ids, () => ({ type: "make", job: newId("job") }))
  }, [tell])
  const open = useCallback((show: Show) => set({ now: { ...show, revision: show.revision + 1 }, past: [], future: [] }), [])
  useService(now, tell)
  return { show: now, change, settle, undo, redo, tell, make, open, last: past[past.length - 1]?.name, next: future[0]?.name }
}

function useService(show: Show, tell: (ids: readonly string[], event: ShotEvent) => void) {
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>[]>())
  useEffect(() => {
    const running = new Set<string>()
    let order = 0
    for (const shot of shotsIn(show).values()) {
      const job = shot.life.job
      if (!job) continue
      const key = `${job.id}${job.state === "stopping" ? "-stop" : ""}`
      running.add(key)
      order += 1
      if (timers.current.has(key)) continue
      const report = (state: "running" | "done" | "cancelled", after: number) => setTimeout(() => tell([shot.id], { type: "reported", job: job.id, state }), after)
      timers.current.set(key, job.state === "stopping" ? [report("cancelled", 900)] : [report("running", 700 + order * 250), report("done", 4200 + order * 900)])
    }
    for (const [key, all] of timers.current) if (!running.has(key)) {
      all.forEach(clearTimeout)
      timers.current.delete(key)
    }
  }, [show, tell])
  useEffect(() => () => {
    for (const all of timers.current.values()) all.forEach(clearTimeout)
    timers.current.clear()
  }, [])
}

export const price = (shots: readonly Shot[]) => `$${(shots.reduce((sum, { length }) => sum + length / 24, 0) * 0.14).toFixed(2)}`
export const toMake = (shots: readonly Shot[]) => shots.filter(({ life }) => !life.job && !(isOkay(life) && life.video === life.revision) && life.video !== life.revision)
