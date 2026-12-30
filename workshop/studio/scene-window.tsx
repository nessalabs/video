import { ChevronLeft, ChevronRight, Redo2, Scissors, Trash2, Undo2 } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react"
import { Chat, Divider, FocusWindow, IconButton, Select, SoundList, Tabs, TextField, Timeline, timelineFit, timelineHeight, Transport, Viewer, ZoomControl } from "../../src/index.ts"
import { ready, step, type Recording, type RecordingEvent } from "../../src/studio/model/camera-recording.ts"
import { cameraAt } from "../stage/engine.ts"
import { usePlayback } from "../editor/clock.ts"
import { clipsOf, joinsOf, movedClip, setShot, splitShot, without } from "./clips.ts"
import { EditPanel, nudged, useHearing, type Chosen } from "./edit-panel.tsx"
import { Finish } from "./finish.tsx"
import { listed, personIn } from "./people.tsx"
import { characterOf, editEpisode, editScene, editShot, firstName, lengthOf, placed, rate, repicture, second, worldOf, type Cue, type Episode, type Scene } from "./show.ts"
import { usePeaks, useSounds } from "./sound.ts"
import { cueFrom, kinds, library, nearest } from "./sounds.ts"
import { layersAt, Stage, useStrips } from "./stage-view.tsx"
import type { Talks } from "./talks.tsx"
import type { useShow } from "./store.ts"
import { useKeys, useRoom } from "./use.ts"

const listedSounds = library.map((one) => ({ ...one, length: `${one.seconds} s` }))

export type SceneWindowProps = { store: ReturnType<typeof useShow>; talks: Talks; episode: Episode; scene: Scene; startShot: string | null; startEdit: Chosen | null; onScene: (id: string) => void; onClose: () => void }

export function SceneWindow({ store, talks, episode, scene, startShot, startEdit, onScene, onClose }: SceneWindowProps) {
  const { show, change, settle } = store
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const everything = useMemo(() => placed(episode.scenes), [episode])
  const offset = everything.find((one) => one.scene.id === scene.id)?.start ?? 0
  const all = useMemo(() => everything.filter((one) => one.scene.id === scene.id).map((one) => ({ ...one, start: one.start - offset, sceneStart: 0 })), [everything, scene.id, offset])
  const length = lengthOf(scene.shots)
  const begin = all.find(({ shot }) => shot.id === (startEdit && startEdit.kind !== "cue" ? startEdit.id : startShot))?.start ?? 0
  const { frame, playing, looping, setPlaying, setLooping, seek } = usePlayback(length, rate.num, begin)
  const [chosen, setChosen] = useState<Chosen>(startEdit ?? { kind: "shot", id: startShot ?? scene.shots[0]!.id })
  const [side, setSide] = useState(startEdit ? "edit" : "chat")
  const [ask, setAsk] = useState("")
  const [width, setWidth] = useState(340)
  const [box, room, high] = useRoom()
  const [zoom, setZoom] = useState<number | null>(null)
  const narrow = room < 600
  const widest = Math.max(280, Math.min(480, Math.round(room * 0.42)))
  const beside = Math.min(width, widest)
  const compact = room < 560
  const fit = Math.max(0.5, timelineFit(room, length, compact))
  const pixels = zoom ?? fit
  const strips = useStrips(scene.shots, show)
  const peaks = usePeaks()
  const { hearing, hear, stop } = useHearing()
  const [below, setBelow] = useState("timeline")
  const [kind, setKind] = useState<(typeof kinds)[number]["value"]>("all")
  const [find, setFind] = useState("")

  const { layers, dark, at: under } = useMemo(() => layersAt(all, Math.min(frame, length - 1)), [all, frame, length])
  const at = under ?? all[0]!
  const { clips, heard, tracks } = useMemo(() => clipsOf(all, episode, offset, strips, peaks, (id) => firstName(characterOf(show, id)!)), [all, episode, offset, strips, peaks, show.characters])
  useSounds(heard, frame, playing)

  const whole = timelineHeight(tracks, 1)
  const [tall, setTall] = useState<number | null>(null)
  const tallest = Math.max(120, high - 270)
  const lanes = Math.min(tall ?? whole, tallest)

  const tallness = narrow ? whole : lanes

  const others = length - at.shot.length
  const [recording, setRecording] = useState<Recording>(() => ready(Math.max(second, scene.budget - others)))
  const now = useRef(recording)
  const live = useRef({ angle: 0, tilt: 0, zoom: 35 })
  const send = useCallback((event: RecordingEvent) => {
    const next = step(now.current, event)
    now.current = next.recording
    setRecording(next.recording)
    if (next.kept) {
      const { shot, samples, length } = next.kept
      change("camera recording", (all) => editShot(all, shot, (one) => repicture({ ...one, length }, (picture) => ({ ...picture, camera: { ...picture.camera, ...samples[0]!, move: "recorded", samples } }))))
    }
  }, [change])
  useEffect(() => send({ type: "budget", budget: Math.max(second, scene.budget - others) }), [scene.budget, others, send])
  const shotId = at.shot.id
  const lastShot = useRef(shotId)
  useEffect(() => {
    if (lastShot.current !== shotId) send({ type: "left", shot: lastShot.current })
    lastShot.current = shotId
  }, [shotId, send])
  const recordingNow = recording.phase === "recording"
  useEffect(() => {
    if (!recordingNow) return
    const from = performance.now()
    let next = requestAnimationFrame(function tick(time) {
      send({ type: "moved", at: Math.floor(((time - from) / 1000) * second), aim: { ...live.current } })
      next = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(next)
  }, [recordingNow, send])
  const record = () => {
    setPlaying(false)
    seek(at.start)
    const { angle, tilt, zoom } = cameraAt(at.shot.picture.camera, 0, at.shot.length)
    live.current = { angle, tilt, zoom }
    send({ type: "start", shot: at.shot.id, aim: live.current })
  }
  const seen = recording.phase === "ready" ? layers : [{ picture: { ...at.shot.picture, camera: { ...at.shot.picture.camera, move: "recorded" as const, samples: recording.samples } }, frame: recording.length, length: Math.max(1, recording.length), speaking: null, finished: false }]

  const aim = (by: { angle?: number; tilt?: number; zoom?: number }) => {
    if (recording.phase === "recorded") return
    if (recordingNow) {
      const next = nudged({ ...at.shot.picture.camera, ...live.current, samples: undefined }, by)
      live.current = { angle: next.angle, tilt: next.tilt, zoom: next.zoom }
      return
    }
    setPlaying(false)
    change("camera", (one) => editShot(one, at.shot.id, (shot) => repicture(shot, (picture) => ({ ...picture, camera: nudged(picture.camera, by) }))), `${at.shot.id}:drag`)
  }
  const held = useRef<{ x: number; y: number } | null>(null)
  const grab = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      held.current = { x: event.clientX, y: event.clientY }
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (!held.current) return
      const by = { angle: (held.current.x - event.clientX) * 0.28, tilt: (event.clientY - held.current.y) * 0.18 }
      held.current = { x: event.clientX, y: event.clientY }
      if (by.angle || by.tilt) aim(by)
    },
    onLostPointerCapture: () => {
      held.current = null
      settle()
    },
    onWheel: (event: WheelEvent) => aim({ zoom: Math.exp(-event.deltaY * 0.0012) }),
  }

  const pick = (ids: readonly string[]) => {
    const id = ids[ids.length - 1]
    if (!id) return
    const line = id.startsWith("line:")
    const shot = all.find((one) => one.shot.id === (line ? id.slice(5) : id))
    if (shot && (frame < shot.start || frame >= shot.start + shot.shot.length)) seek(shot.start)
    setChosen(shot ? { kind: line ? "line" : "shot", id: shot.shot.id } : { kind: "cue", id })
    if (!shot || line) setSide("edit")
  }
  const cut = (id: string) => {
    setChosen({ kind: "cut", id })
    setSide("edit")
    seek(all.find(({ shot }) => shot.id === id)?.start ?? frame)
  }
  const drop = () => {
    if (chosen.kind === "line") change("line", (one) => setShot(one, chosen.id, () => ({ line: null })))
    else if (chosen.kind === "cue" || scene.shots.length > 1) change("delete", (one) => without(one, episode, chosen.kind === "cue" ? chosen.id : at.shot.id))
    setChosen({ kind: "shot", id: at.shot.id })
  }
  useEffect(() => {
    if (playing || recordingNow) return
    setChosen((one) => (one.kind === "shot" && one.id !== shotId ? { kind: "shot", id: shotId } : one))
  }, [shotId, playing, recordingNow])
  const soundAt = Math.min(frame, length - 12)
  const listen = (id: string | null) => {
    if (!id) return stop()
    setPlaying(false)
    hear(id, cueFrom(id, 0), 1)
  }
  const add = (cue: Cue) => {
    stop()
    const music = library.some(({ id, kind }) => id === cue.sound && kind === "music")
    change("sound", (one) => (music ? editEpisode(one, episode.id, (now) => ({ ...now, music: [...now.music, { ...cue, at: cue.at + offset }] })) : editScene(one, scene.id, (now) => ({ ...now, effects: [...now.effects, cue] }))))
    setChosen({ kind: "cue", id: cue.id })
    setSide("edit")
    setFind("")
    setBelow("timeline")
  }
  const split = () => change("split", (one) => splitShot(one, scene, at.shot.id, frame - at.start))
  useKeys(true, { frame, length, playing, seek, setPlaying, undo: store.undo, redo: store.redo, more: below === "timeline" ? { s: split, Delete: drop, Backspace: drop } : {} })

  const number = episode.scenes.indexOf(scene)
  const neighbour = (by: number) => episode.scenes[number + by]
  const talk = talks.of(scene.id)
  const chat = (
    <Chat
      label={`Message about ${scene.name}`}
      messages={talk.messages}
      people={listed(show)}
      person={personIn}
      thinking={talk.thinking}
      start={ask}
      placeholder={`Say what ${at.label} should be`}
      onSend={(text) => (setAsk(""), talks.say(scene.id, at.shot.id, text))}
      onPick={(message, option) => talks.pick(scene.id, at.shot.id, message, option)}
      onUndo={(message) => talks.undo(scene.id, message)}
    />
  )
  const edit = (
    <EditPanel show={show} episode={episode} scene={scene} at={at} chosen={chosen} change={change} settle={settle} recording={recording} onRecord={record} onEnd={() => send({ type: "end", at: recording.phase === "recording" ? recording.length : 0 })} onKeep={() => send({ type: "keep" })} onDiscard={() => send({ type: "discard" })} onRaise={() => change("scene time", (one) => editScene(one, scene.id, (all) => ({ ...all, budget: others + (recording.phase === "ready" ? all.budget : recording.length) })))} onAsk={(text) => (setAsk(text), setSide("chat"))} onDone={() => setChosen({ kind: "shot", id: at.shot.id })} />
  )
  useEffect(() => talks.onHear((cue: Cue | null, version) => (cue ? hear("chat", cue, version) : stop())), [talks])

  return (
    <FocusWindow
      name={`Scene ${number + 1}, ${scene.name}`}
      open
      onClose={onClose}
      bar={
        <>
          <IconButton name="Scene before" disabled={!neighbour(-1)} onClick={() => onScene(neighbour(-1)!.id)}><ChevronLeft aria-hidden /></IconButton>
          <Select look="bare" label="Scene" value={scene.id} options={episode.scenes.map((one, i) => ({ value: one.id, name: `${i + 1}  ${one.name}` }))} onChange={onScene} />
          <IconButton name="Next scene" disabled={!neighbour(1)} onClick={() => onScene(neighbour(1)!.id)}><ChevronRight aria-hidden /></IconButton>
          <IconButton name={store.last ? `Undo ${store.last}` : "Undo"} keys="⌘Z" disabled={!store.last} onClick={store.undo}><Undo2 aria-hidden /></IconButton>
          {!narrow && <IconButton name={store.next ? `Redo ${store.next}` : "Redo"} keys="⇧⌘Z" disabled={!store.next} onClick={store.redo}><Redo2 aria-hidden /></IconButton>}
        </>
      }
      actions={<Finish scene={scene} store={store} />}
    >
      <div className="st-scene" ref={box} data-narrow={narrow || undefined}>
        <div className="st-scene-main">
          <div className="st-scene-view" data-recording={recordingNow || undefined} {...grab}>
            <Viewer aspect={16 / 9} label={`${at.label}, ${at.shot.what}`}>
              <Stage layers={seen} dark={recording.phase === "ready" ? dark : 0} world={world} label={`${at.label}, ${at.shot.what}`} />
              {recordingNow && <span className="st-recording">Recording. Drag to move, scroll to zoom.</span>}
            </Viewer>
          </div>
          <div className="st-under">
            <Transport frame={recording.phase === "ready" ? frame : at.start + recording.length} length={length} rate={rate} playing={playing} looping={looping} onPlay={setPlaying} onSeek={seek} onLoop={setLooping} />
          </div>
        </div>
        {!narrow && <Divider label="Chat and edit width" direction="across" grows={-1} size={beside} min={280} max={widest} normal={Math.min(340, widest)} onSize={setWidth} />}
        <aside className="st-scene-side" style={narrow ? undefined : { width: beside }}>
          <Tabs label="Chat or edit" value={side} onChange={setSide} tabs={[{ value: "chat", name: "Chat", panel: chat }, { value: "edit", name: "Edit", panel: edit }]} />
        </aside>
        {!narrow && <Divider label="Timeline height" direction="down" grows={-1} size={lanes} min={120} max={Math.min(whole, tallest)} normal={Math.min(whole, tallest)} onSize={setTall} />}
        <section className="st-scene-time" aria-label="Scene timeline">
          <Tabs
            label="Timeline or sounds"
            value={below}
            onChange={setBelow}
            end={below === "timeline" ? (
              <>
                <IconButton name="Split" keys="S" onClick={split}><Scissors aria-hidden /></IconButton>
                <IconButton name="Delete" keys="⌫" onClick={drop}><Trash2 aria-hidden /></IconButton>
                <span className="st-gap" />
                {!narrow && <ZoomControl value={pixels} min={0.5} max={24} onChange={setZoom} onFit={() => setZoom(null)} />}
              </>
            ) : (
              <>
                <span className="st-gap" />
                {!narrow && <Select look="bare" label="Kind of sound" value={kind} options={kinds} onChange={(to) => setKind(to as typeof kind)} />}
                <TextField label="Find or describe a sound" placeholder="Find or describe" value={find} onChange={(event) => setFind(event.target.value)} />
              </>
            )}
            tabs={[
              { value: "timeline", name: "Timeline", kept: true, panel: (
                <div className="st-lanes" style={{ height: tallness }}>
                  <Timeline
                    revision={show.revision}
                    tracks={tracks}
                    clips={clips}
                    rate={rate}
                    length={length}
                    playhead={frame}
                    pixelsPerFrame={pixels}
                    selected={[chosen.kind === "line" ? `line:${chosen.id}` : chosen.kind === "cut" ? "" : chosen.id]}
                    joins={joinsOf(all, chosen.kind === "cut" ? chosen.id : null)}
                    bands={[all.map(({ shot, start, label }) => ({ id: shot.id, from: start, to: start + shot.length, name: `${label}  ${shot.what}`, on: shot.id === at.shot.id }))]}
                    onBand={(id) => pick([id])}
                    compact={compact}
                    playing={playing}
                    onSeek={(to) => (setPlaying(false), seek(to))}
                    onSelect={pick}
                    onChange={(clip) => change("move", (one) => movedClip(one, episode, all, offset, { revision: show.revision, tracks, clips }, clip))}
                    onDelete={drop}
                    onZoom={(to) => setZoom(Math.min(24, Math.max(0.5, to)))}
                    onJoin={(join) => cut(all.find(({ start }) => start === join.at)!.shot.id)}
                  />
                </div>
              ) },
              { value: "sounds", name: "Sounds", panel: (
                <div className="st-sounds" style={{ height: tallness }}>
                  <SoundList sounds={listedSounds.filter((one) => kind === "all" || one.kind === kind)} find={find} hearing={hearing} onHear={listen} onAdd={(id) => add(cueFrom(id, soundAt))} onMake={(name) => add(cueFrom(nearest(name), soundAt, `${name[0]!.toUpperCase()}${name.slice(1)}`))} />
                </div>
              ) },
            ]}
          />
        </section>
      </div>
    </FocusWindow>
  )
}
