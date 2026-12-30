import { Copy, ChevronLeft, ChevronRight, Maximize2, Scissors, Trash2 } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { Divider, IconButton, SceneList, Timeline, timelineFit, Transport, Viewer, ZoomControl, type MenuItem } from "../../src/index.ts"
import { usePlayback } from "../editor/clock.ts"
import { clipsOf, copyShot, joinsOf, movedClip, shift, splitShot, without } from "./clips.ts"
import type { Chosen } from "./edit-panel.tsx"
import { sceneSays, stageWord } from "./finish.tsx"
import { characterOf, firstName, inScene, placed, rate, worldOf, type Episode } from "./show.ts"
import { usePeaks, useSounds } from "./sound.ts"
import { layersAt, Stage, useStrips } from "./stage-view.tsx"
import { Person } from "./people.tsx"
import { blankScene, putScenes } from "./writing.ts"
import type { useShow } from "./store.ts"
import { useKeys, useRoom } from "./use.ts"

export type EditPlaceProps = { store: ReturnType<typeof useShow>; episode: Episode; busy: boolean; watching: boolean; onWatching: (on: boolean) => void; onOpen: (scene: string, shot: string | null, edit?: Chosen) => void }

export function EditPlace({ store, episode, busy, watching, onWatching, onOpen }: EditPlaceProps) {
  const { show, change } = store
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const all = useMemo(() => placed(episode.scenes), [episode])
  const shots = useMemo(() => all.map(({ shot }) => shot), [all])
  const length = Math.max(1, shots.reduce((sum, one) => sum + one.length, 0))
  const { frame, playing, looping, setPlaying, setLooping, seek } = usePlayback(length, rate.num, 0)
  const [selected, setSelected] = useState<string | null>(null)
  const [box, room] = useRoom()
  const [zoom, setZoom] = useState<number | null>(null)
  const [tall, setTall] = useState(330)
  const [listWidth, setListWidth] = useState(264)
  const small = room < 700
  const listed = room >= 560
  const widest = Math.max(200, Math.min(400, Math.round(room * 0.34)))
  const list = Math.min(listWidth, widest)
  const fit = Math.max(0.3, timelineFit(room, length, small))
  const pixels = zoom ?? fit
  const strips = useStrips(shots, show)
  const peaks = usePeaks()
  const { clips, heard, tracks } = useMemo(() => clipsOf(all, episode, 0, strips, peaks, (id) => firstName(characterOf(show, id)!)), [all, episode, strips, peaks, show.characters])

  const [over, setOver] = useState<{ scene: string; shot: string | null } | null>(null)
  const [loop, setLoop] = useState<{ from: number; to: number; at: number } | null>(null)
  const wait = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (wait.current) clearTimeout(wait.current)
    if (!over || playing) return setLoop(null)
    wait.current = setTimeout(() => {
      const mine = all.filter(({ scene, shot }) => (over.shot ? shot.id === over.shot : scene.id === over.scene))
      const last = mine[mine.length - 1]
      if (last) setLoop({ from: mine[0]!.start, to: last.start + last.shot.length, at: performance.now() })
    }, 140)
    return () => void (wait.current && clearTimeout(wait.current))
  }, [over, playing, all])
  const [looped, setLooped] = useState(0)
  useEffect(() => {
    if (!loop) return
    let next = requestAnimationFrame(function tick(now) {
      setLooped(loop.from + (Math.floor((Math.max(0, now - loop.at) / 1000) * rate.num) % (loop.to - loop.from)))
      next = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(next)
  }, [loop])
  const looks = loop ? looped : Math.min(frame, length - 1)
  const { layers, dark, at } = useMemo(() => layersAt(all, looks), [all, looks])
  const here = useMemo(() => layersAt(all, Math.min(frame, length - 1)).at, [all, frame, length])
  useSounds(heard, frame, playing && !busy)
  useEffect(() => {
    if (busy) setPlaying(false)
  }, [busy, setPlaying])

  const focus = () => {
    const wanted = all.find(({ shot }) => shot.id === selected || `line:${shot.id}` === selected) ?? here
    if (wanted) onOpen(wanted.scene.id, wanted.shot.id)
  }
  const split = () => here && change("split", (one) => splitShot(one, here.scene, here.shot.id, frame - here.start))
  const drop = (id = selected) => {
    if (!id || (all.length < 2 && all[0]?.shot.id === id)) return
    change("delete", (one) => without(one, episode, id))
    setSelected(null)
  }
  useKeys(!busy, { frame, length, playing, seek, setPlaying, undo: store.undo, redo: store.redo, more: { f: focus, F: focus, s: split, Delete: () => drop(), Backspace: () => drop(), Escape: () => (watching ? onWatching(false) : setSelected(null)) } })

  const menuFor = (id: string): readonly MenuItem[] => {
    const one = all.find(({ shot }) => shot.id === id)
    if (!one) return []
    return [
      { name: `Focus on ${one.label}`, keys: "F", icon: <Maximize2 />, onSelect: () => onOpen(one.scene.id, id) },
      "divider",
      { name: "Move earlier", icon: <ChevronLeft />, disabled: all[0] === one, onSelect: () => change("move", (now) => shift(now, episode, id, -1)) },
      { name: "Move later", icon: <ChevronRight />, disabled: all[all.length - 1] === one, onSelect: () => change("move", (now) => shift(now, episode, id, 1)) },
      { name: "Duplicate", icon: <Copy />, onSelect: () => change("duplicate", (now) => copyShot(now, one.scene, id)) },
      { name: "Delete", keys: "⌫", icon: <Trash2 />, disabled: all.length < 2, onSelect: () => drop(id) },
    ]
  }
  const pick = (id: string) => {
    const one = all.find(({ shot }) => shot.id === id)
    setSelected(id)
    if (one && (frame < one.start || frame >= one.start + one.shot.length)) seek(one.start)
  }
  const openClip = (id: string) => {
    if (id.startsWith("line:")) {
      const shot = id.slice(5)
      return onOpen(all.find((one) => one.shot.id === shot)!.scene.id, shot, { kind: "line", id: shot })
    }
    const shot = all.find((one) => one.shot.id === id)
    if (shot) return onOpen(shot.scene.id, id)
    const home = all.find(({ scene }) => scene.effects.some((cue) => cue.id === id)) ?? all.find(({ start, shot }) => (episode.music.find((cue) => cue.id === id)?.at ?? 0) < start + shot.length)
    if (home) onOpen(home.scene.id, null, { kind: "cue", id })
  }

  const picture = (
    <Viewer aspect={16 / 9} label="Episode">
      <Stage layers={layers} dark={dark} world={world} label={at ? `${at.label}, ${at.shot.what}` : "Nothing yet"} />
    </Viewer>
  )
  const transport = <Transport frame={frame} length={length} rate={rate} playing={playing} looping={looping} onPlay={setPlaying} onSeek={seek} onLoop={setLooping} />
  if (watching)
    return (
      <div className="st-watch">
        {picture}
        <div className="st-under">{transport}</div>
      </div>
    )
  return (
    <div className="st-edit" ref={box}>
      <div className="st-edit-top">
        {listed && <aside className="st-list" style={{ width: list }}>
          <SceneList
            scenes={episode.scenes.map((scene, i) => ({ id: scene.id, number: i + 1, name: scene.name, value: sceneSays(scene), shots: all.filter((one) => one.scene === scene).map(({ shot, label }) => ({ id: shot.id, label, name: shot.what, value: stageWord(shot, scene) === sceneSays(scene) ? undefined : stageWord(shot, scene) })) }))}
            current={here?.shot.id ?? null}
            onPick={pick}
            onOpen={(scene, shot) => onOpen(scene, shot ?? null)}
            onHover={setOver}
            menuFor={menuFor}
            onAdd={() => {
              const scene = blankScene(episode, null)
              change("new scene", (all) => putScenes(all, episode.id, null, [scene]))
              onOpen(scene.id, null)
            }}
          />
        </aside>}
        {listed && <Divider label="Scene list width" direction="across" grows={1} size={list} min={200} max={widest} normal={Math.min(264, widest)} onSize={setListWidth} />}
        <main className="st-view">
          {picture}
          <div className="st-under">{transport}</div>
        </main>
      </div>
      <Divider label="Timeline height" direction="down" grows={-1} size={tall} min={180} max={440} normal={330} onSize={setTall} />
      <section className="st-timeline" style={{ height: tall }}>
        <div className="st-tools">
          <IconButton name="Split" keys="S" onClick={split}><Scissors aria-hidden /></IconButton>
          <IconButton name="Delete" keys="⌫" disabled={!selected} onClick={() => drop()}><Trash2 aria-hidden /></IconButton>
          <IconButton name={here ? `Focus on ${here.label}` : "Focus"} keys="F" onClick={focus}><Maximize2 aria-hidden /></IconButton>
          {here && <span className="st-who">{inScene(here.scene).map((id) => <Person key={id} id={id} />)}</span>}
          <span className="st-gap" />
          <ZoomControl value={pixels} min={0.3} max={24} onChange={setZoom} onFit={() => setZoom(null)} />
        </div>
        <div className="st-lanes">
          <Timeline
            revision={show.revision}
            tracks={tracks}
            clips={clips}
            rate={rate}
            length={length}
            playhead={frame}
            pixelsPerFrame={pixels}
            selected={selected ? [selected] : []}
            joins={joinsOf(all, null).filter(({ quiet }) => !quiet || pixels > 2)}
            bands={[
              episode.scenes.map((scene, i) => ({ id: scene.id, from: all.find((one) => one.scene === scene)!.start, to: all.find((one) => one.scene === scene)!.start + scene.shots.reduce((sum, one) => sum + one.length, 0), name: `${i + 1}  ${scene.name}` })),
              all.map(({ shot, start, label }) => ({ id: shot.id, from: start, to: start + shot.length, name: label, on: shot.id === here?.shot.id })),
            ]}
            onBand={(id) => (episode.scenes.some((scene) => scene.id === id) ? onOpen(id, null) : pick(id))}
            compact={small}
            playing={playing}
            menuFor={menuFor}
            onOpen={openClip}
            onSeek={(to) => (setPlaying(false), seek(to))}
            onSelect={(ids) => (ids[0] ? pick(ids[0]) : setSelected(null))}
            onChange={(clip) => change("move", (one) => movedClip(one, episode, all, { revision: show.revision, tracks, clips }, clip))}
            onDelete={(ids) => drop(ids[0])}
            onZoom={(to) => setZoom(Math.min(24, Math.max(0.3, to)))}
            onJoin={(join) => {
              const one = all.find(({ start }) => start === join.at)!
              onOpen(one.scene.id, one.shot.id, { kind: "cut", id: one.shot.id })
            }}
          />
        </div>
      </section>
    </div>
  )
}
