import { Camera, Check, Pause, Play, Plus, Sun, Timer, Trash2, Users, X } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { Amount, Button, CameraMap, IconButton, Menu, NumberField, Property, RecordButton, Select, TextField } from "../../src/index.ts"
import { over, type Recording } from "../../src/studio/model/camera-recording.ts"
import { cameraAt } from "../stage/engine.ts"
import type { Camera as Shown, Hour, Move, Style } from "../stage/types.ts"
import { setShot } from "./clips.ts"
import { characterOf, editEpisode, editScene, firstName, repicture, editShot, second, type Cue, type CutKind, type Episode, type Placed, type Scene, type Shot, type Show } from "./show.ts"
import { play, type Playing } from "./sound.ts"
import { Person } from "./people.tsx"
import type { Change } from "./store.ts"

export type Chosen = { kind: "shot" | "line" | "cut"; id: string } | { kind: "cue"; id: string }
export type EditProps = {
  show: Show
  episode: Episode
  scene: Scene
  at: Placed
  chosen: Chosen
  change: Change
  settle: () => void
  recording: Recording
  onRecord: () => void
  onEnd: () => void
  onKeep: () => void
  onDiscard: () => void
  onRaise: () => void
  onAsk: (text: string) => void
  onDone: () => void
}

const option = <T extends string>(value: T, name = value[0]!.toUpperCase() + value.slice(1)) => ({ value, name })
const cuts = [option<CutKind>("cut"), option<CutKind>("dissolve"), option<CutKind>("dip to black"), option<CutKind>("wipe")]
const hours = [option<Hour>("night"), option<Hour>("dawn"), option<Hour>("day"), option<Hour>("dusk")]
const styles = [option<Style>("film"), option<Style>("drawn"), option<Style>("soft"), option<Style>("mono", "Black and white")]
const moves: Move[] = ["still", "push in", "pull out", "drift left", "drift right", "rise"]
const secondsOf = (frames: number) => Math.round((frames / second) * 10) / 10

export const nudged = (camera: Shown, by: { angle?: number; tilt?: number; zoom?: number }): Shown => {
  const add = <T extends { angle: number; tilt: number; zoom: number }>(one: T): T => ({ ...one, angle: Math.round((one.angle + (by.angle ?? 0)) * 10) / 10, tilt: Math.round(Math.min(70, Math.max(-14, one.tilt + (by.tilt ?? 0))) * 10) / 10, zoom: Math.round(Math.min(90, Math.max(20, one.zoom * (by.zoom ?? 1))) * 10) / 10 })
  return { ...add(camera), samples: camera.samples?.map(add) }
}

function CutSettings({ shot, first, change, onDone }: { shot: Shot; first: boolean; change: Change; onDone?: () => void }) {
  const set = (kind: CutKind, length = shot.cut.length || 16) => change("transition", (show) => editShot(show, shot.id, (one) => ({ ...one, cut: { kind, length: kind === "cut" ? 0 : length } })), `${shot.id}:cut`)
  if (first) return null
  return (
    <>
      <Property name={onDone ? "Kind" : "Starts with"}><Select label="Transition" value={shot.cut.kind} options={cuts} onChange={(kind) => set(kind as CutKind)} /></Property>
      {shot.cut.kind !== "cut" && <Property name={onDone ? "Length" : "Lasts"}><NumberField label="Transition length" value={secondsOf(shot.cut.length)} min={0.2} max={3} step={0.1} unit="s" onChange={(value) => set(shot.cut.kind, Math.round(value * second))} /></Property>}
    </>
  )
}

const tabs = [["shot", "Shot", Timer], ["camera", "Camera", Camera], ["light", "Light and look", Sun], ["people", "People", Users]] as const
type TabName = (typeof tabs)[number][0]

export function EditPanel(props: EditProps) {
  const { chosen, episode, scene, at, show, change, onDone } = props
  if (chosen.kind === "cue") {
    const cue = [...scene.effects, ...episode.music].find(({ id }) => id === chosen.id)
    if (cue) return <SoundSettings key={cue.id} cue={cue} music={episode.music.includes(cue)} {...props} />
  }
  if (chosen.kind === "cut") {
    const shot = scene.shots.find(({ id }) => id === chosen.id)
    if (shot) return <Head name={`Transition into ${at.shot.id === shot.id ? at.label : "the shot"}`} onDone={onDone}><CutSettings shot={shot} first={false} change={change} onDone={onDone} /></Head>
  }
  if (chosen.kind === "line") {
    const shot = scene.shots.find(({ id }) => id === chosen.id)
    if (shot?.line) return <LineSettings shot={shot} show={show} change={change} onDone={onDone} />
  }
  return <ShotSettings {...props} />
}

function Head({ name, onDone, children }: { name: string; onDone: () => void; children: React.ReactNode }) {
  return (
    <>
      <div className="st-edit-head"><h3 className="heading">{name}</h3><IconButton name="Back to the shot" onClick={onDone}><X aria-hidden /></IconButton></div>
      {children}
    </>
  )
}

function ShotSettings(props: EditProps) {
  const { show, episode, scene, at, change, settle, recording, onRecord, onEnd, onKeep, onDiscard, onRaise, onAsk } = props
  const { shot } = at
  const [tab, setTab] = useState<TabName>("shot")
  const camera = shot.picture.camera
  const set = (name: string, edit: (picture: Shot["picture"]) => Shot["picture"]) => change(name, (now) => editShot(now, shot.id, (one) => repicture(one, edit)), `${shot.id}:${name}`)
  const aim = (edit: Partial<Shown>) => set("camera", (picture) => ({ ...picture, camera: { ...picture.camera, ...edit } }))
  const grade = (edit: Partial<Shot["picture"]["grade"]>) => set("look", (picture) => ({ ...picture, grade: { ...picture.grade, ...edit } }))
  const subject = shot.picture.people.find(({ who }) => who === camera.on)
  const middle = subject ?? { x: shot.picture.people.reduce((sum, { x }) => sum + x, 0) / Math.max(1, shot.picture.people.length), z: shot.picture.people.reduce((sum, { z }) => sum + z, 0) / Math.max(1, shot.picture.people.length) }
  const spare = recording.phase === "ready" ? 0 : over(recording)
  const inUse = scene.shots.reduce((sum, { length }) => sum + length, 0)
  const ending = camera.move === "still" ? undefined : cameraAt(camera, shot.length - 1, shot.length)
  return (
    <>
      <div className="st-icon-tabs" role="tablist" aria-label="Shot settings">
        {tabs.map(([id, name, Icon]) => <IconButton key={id} name={name} role="tab" aria-selected={tab === id} aria-pressed={undefined} data-on={tab === id || undefined} onClick={() => setTab(id)}><Icon aria-hidden /></IconButton>)}
      </div>
      {tab === "shot" && (
        <>
          <Property name="Shows"><TextField label="What the shot shows" value={shot.what} onChange={(event) => change("description", (now) => editShot(now, shot.id, (one) => ({ ...one, what: event.target.value })), `${shot.id}:what`)} onBlur={settle} /></Property>
          <Property name="Length"><NumberField label="Shot length" value={secondsOf(shot.length)} min={0.5} max={20} step={0.1} unit="s" onSettled={settle} onChange={(value) => change("length", (now) => setShot(now, shot.id, () => ({ length: Math.round(value * second) })), `${shot.id}:length`)} /></Property>
          <CutSettings shot={shot} first={episode.scenes[0]?.shots[0]?.id === shot.id} change={change} />
          {shot.line && <Property name={firstName(characterOf(show, shot.line.who)!)}><TextField label="Line" value={shot.line.text} onChange={(event) => change("line", (now) => setShot(now, shot.id, (one) => ({ line: one.line && { ...one.line, text: event.target.value } })), `${shot.id}:line`)} onBlur={settle} /></Property>}
          <Property name="Scene time" changed={inUse > scene.budget} onReset={undefined}><NumberField label="Scene time" value={secondsOf(scene.budget)} min={1} max={120} step={1} unit="s" onSettled={settle} onChange={(value) => change("scene time", (now) => editScene(now, scene.id, (one) => ({ ...one, budget: Math.round(value * second) })), `${scene.id}:budget`)} /><span className="st-budget small" data-over={inUse > scene.budget || undefined}>{secondsOf(inUse)} s used</span></Property>
        </>
      )}
      {tab === "camera" && (
        <>
          <CameraMap people={shot.picture.people.map(({ who, x, z, turn }) => ({ id: who, name: firstName(characterOf(show, who)!), x, z, turn }))} on={middle} angle={camera.angle} distance={camera.distance} zoom={camera.zoom} to={ending && { angle: ending.angle, distance: ending.distance }} onMove={(to) => aim({ ...nudged(camera, { angle: to.angle - camera.angle }), distance: to.distance })} onSettled={settle} />
          <div className="st-record">
            {recording.phase === "recorded" ? (
              <div className="st-recorded">
                <span>{secondsOf(recording.length)} s recorded</span>
                <Button look="main" icon={<Check aria-hidden />} onClick={onKeep}>Keep</Button>
                <Button onClick={onDiscard}>Discard</Button>
              </div>
            ) : (
              <RecordButton recording={recording.phase === "recording"} length={`${secondsOf(recording.phase === "recording" ? recording.length : 0).toFixed(1)}`} budget={`${secondsOf(recording.budget).toFixed(1)} s`} part={recording.phase === "recording" ? recording.length / recording.budget : 0} over={spare > 0} onStart={onRecord} onEnd={onEnd} />
            )}
            {spare > 0 && <p className="st-over"><span>{secondsOf(spare)} s over the scene’s time</span><Button onClick={onRaise}>Raise to {secondsOf(scene.budget + spare)} s</Button></p>}
          </div>
          <Property name="On"><Select label="Camera is on" value={camera.on ?? "all"} options={[{ value: "all", name: "Everyone" }, ...shot.picture.people.map(({ who }) => ({ value: who, name: firstName(characterOf(show, who)!) }))]} onChange={(on) => aim({ on: on === "all" ? null : on })} /></Property>
          <Property name="Move"><Select label="Camera move" value={camera.move} options={[...moves.map((move) => option<string>(move)), ...(camera.samples?.length ? [{ value: "recorded", name: "Your recording" }] : [])]} onChange={(move) => aim({ move: move as Move })} /></Property>
          <Amount name="Angle" value={Math.round(camera.angle)} min={-180} max={180} normal={0} unit="°" onChange={(angle) => aim(nudged(camera, { angle: angle - camera.angle }))} onSettled={settle} />
          <Amount name="Height" value={Math.round(camera.tilt)} min={-14} max={60} normal={0} unit="°" onChange={(tilt) => aim(nudged(camera, { tilt: tilt - camera.tilt }))} onSettled={settle} />
          <Amount name="Zoom" value={Math.round(camera.zoom)} min={20} max={90} normal={35} unit="mm" onChange={(zoom) => aim(nudged(camera, { zoom: zoom / camera.zoom }))} onSettled={settle} />
        </>
      )}
      {tab === "light" && (
        <>
          <Property name="Time"><Select label="Time of day" value={shot.picture.hour} options={hours} onChange={(hour) => set("time of day", (picture) => ({ ...picture, hour: hour as Hour }))} /></Property>
          <Property name="Style"><Select label="Style" value={shot.picture.grade.style} options={styles} onChange={(style) => grade({ style: style as Style })} /></Property>
          <Amount name="Warmth" value={shot.picture.grade.warmth} min={-100} max={100} normal={0} onChange={(warmth) => grade({ warmth })} onSettled={settle} />
          <Amount name="Contrast" value={shot.picture.grade.contrast} min={-100} max={100} normal={0} onChange={(contrast) => grade({ contrast })} onSettled={settle} />
          <Button className="st-wide" onClick={() => change("scene look", (now) => scene.shots.reduce((next, { id }) => (id === shot.id ? next : editShot(next, id, (one) => repicture(one, (picture) => ({ ...picture, hour: shot.picture.hour, grade: shot.picture.grade })))), now))}>Use in the whole scene</Button>
        </>
      )}
      {tab === "people" && (
        <div className="st-people">
          {shot.picture.people.map(({ who }) => (
            <div key={who} className="st-person-row">
              <Person id={who} onClick={() => onAsk(`@${firstName(characterOf(show, who)!).toLowerCase()} `)} />
              <IconButton name={`Take ${firstName(characterOf(show, who)!)} out`} onClick={() => set("people", (picture) => ({ ...picture, people: picture.people.filter((one) => one.who !== who), camera: { ...picture.camera, on: picture.camera.on === who ? null : picture.camera.on } }))}><X aria-hidden /></IconButton>
            </div>
          ))}
          <Menu items={show.characters.filter(({ id }) => !shot.picture.people.some(({ who }) => who === id)).map((one) => ({ name: one.name, onSelect: () => set("people", (picture) => ({ ...picture, people: [...picture.people, { who: one.id, x: Math.min(1.4, Math.max(-0.75, ...picture.people.map(({ x }) => x)) + 0.75), z: 0.1, turn: -25, pose: "stand", mood: "calm", facing: picture.people[0]?.who ?? null }] })) }))}>
            <Button look="bare" icon={<Plus aria-hidden />}>Add someone</Button>
          </Menu>
        </div>
      )}
    </>
  )
}

function LineSettings({ shot, show, change, onDone }: { shot: Shot; show: Show; change: Change; onDone: () => void }) {
  const line = shot.line!
  return (
    <Head name="Line" onDone={onDone}>
      <Property name="Said by"><Select label="Said by" value={line.who} options={show.characters.map(({ id, name }) => ({ value: id, name }))} onChange={(who) => change("speaker", (now) => setShot(now, shot.id, () => ({ line: { ...line, who } })))} /></Property>
      <textarea className="cr-field st-line body" aria-label="Line" value={line.text} rows={3} onChange={(event) => change("line", (now) => setShot(now, shot.id, () => ({ line: { ...line, text: event.target.value } })), `${shot.id}:line`)} />
      <Property name="Starts at"><NumberField label="Line starts at" value={secondsOf(line.at)} min={0} max={secondsOf(shot.length)} step={0.1} unit="s" onChange={(value) => change("line", (now) => setShot(now, shot.id, () => ({ line: { ...line, at: Math.round(value * second) } })), `${shot.id}:at`)} /></Property>
      <Button className="st-wide" icon={<Trash2 aria-hidden />} onClick={() => (change("line", (now) => setShot(now, shot.id, () => ({ line: null }))), onDone())}>Remove line</Button>
    </Head>
  )
}

export function useHearing() {
  const [hearing, setHearing] = useState<string | null>(null)
  const now = useRef<{ playing: Playing; timer: ReturnType<typeof setTimeout> } | null>(null)
  const stop = () => {
    if (now.current) {
      now.current.playing.stop()
      clearTimeout(now.current.timer)
      now.current = null
    }
    setHearing(null)
  }
  const hear = (id: string, cue: Pick<Cue, "sound" | "volume" | "fade" | "length">, version: number) => {
    stop()
    const length = Math.min(4, cue.length / second)
    now.current = { playing: play(cue.sound, version, length, cue.volume, cue.fade), timer: setTimeout(stop, length * 1000) }
    setHearing(id)
  }
  useEffect(() => stop, [])
  return { hearing, hear, stop }
}

function SoundSettings({ cue, music, scene, episode, change, settle, onDone }: EditProps & { cue: Cue; music: boolean }) {
  const { hearing, hear, stop } = useHearing()
  const [asked, setAsked] = useState(cue.version > 1)
  const set = (name: string, edit: Partial<Cue>) => {
    const one = (now: Cue) => (now.id === cue.id ? { ...now, ...edit } : now)
    change(name, (show) => (music ? editEpisode(show, episode.id, (now) => ({ ...now, music: now.music.map(one) })) : editScene(show, scene.id, (now) => ({ ...now, effects: now.effects.map(one) }))), `${cue.id}:${name}`)
  }
  return (
    <Head name={cue.name} onDone={onDone}>
      {asked ? (
        <div className="st-versions" role="radiogroup" aria-label={`Versions of ${cue.name}`}>
          {[1, 2, 3, 4, 5].map((version) => (
            <div key={version} className="st-version" data-on={cue.version === version || undefined}>
              <IconButton name={hearing === `${version}` ? "Stop" : `Hear version ${version}`} onClick={() => (hearing === `${version}` ? stop() : hear(`${version}`, cue, version))}>{hearing === `${version}` ? <Pause aria-hidden /> : <Play aria-hidden />}</IconButton>
              <button type="button" role="radio" aria-checked={cue.version === version} onClick={() => set("sound", { version })}>Version {version}{cue.version === version && <Check aria-hidden />}</button>
            </div>
          ))}
        </div>
      ) : (
        <Button className="st-wide" onClick={() => (setAsked(true), hear("1", cue, 1))}>Make five versions</Button>
      )}
      <Amount name="Volume" value={cue.volume} min={-40} max={12} normal={music ? -12 : -10} unit="dB" onChange={(volume) => set("volume", { volume })} onSettled={settle} />
      <Amount name="Fade" value={cue.fade} min={0} max={4} step={0.1} normal={0.5} unit="s" onChange={(fade) => set("fade", { fade })} onSettled={settle} />
    </Head>
  )
}
