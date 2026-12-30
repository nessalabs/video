import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { aimAt } from "../../src/studio/model/camera-recording.ts"
import type { Strip } from "../../src/index.ts"
import { canDraw, draw, pictureKey, portrait, objectPicture } from "../stage/engine.ts"
import { buildBoat, buildKettle, buildLighthouse } from "../stage/sets.ts"
import type { Picture, World } from "../stage/types.ts"
import { rate, type Asset, type Placed, type Shot, type Show, worldOf } from "./show.ts"
import { talking } from "./sound.ts"

export type Layer = { picture: Picture; frame: number; length: number; speaking: string | null; finished: boolean; offset?: number; alpha?: number; wipe?: number }

export const speakingAt = (shot: Shot, frame: number) => (shot.line && frame >= shot.line.at && frame < shot.line.at + talking(shot.line.text) ? shot.line.who : null)
export const isVideo = ({ life }: Shot) => life.video !== null && life.video === life.revision

export function layerOf({ shot, start }: Placed, frame: number): Layer {
  return { picture: shot.picture, frame: Math.max(0, frame - start), length: shot.length, speaking: speakingAt(shot, frame - start), finished: isVideo(shot), offset: (start % 97) / rate.num }
}

export function layersAt(all: readonly Placed[], frame: number): { layers: Layer[]; dark: number; at: Placed | undefined } {
  const index = all.findIndex((one) => frame >= one.start && frame < one.start + one.shot.length)
  const at = all[index] ?? all[all.length - 1]
  if (!at) return { layers: [], dark: 0, at }
  const after = all[index + 1]
  const next = after?.shot.cut
  const mine = at.shot.cut
  const inside = frame - at.start
  const left = at.start + at.shot.length - frame
  if (mine.kind === "dip to black" && index > 0 && inside < mine.length / 2) return { layers: [layerOf(at, frame)], dark: 1 - inside / (mine.length / 2), at }
  if (next?.kind === "dip to black" && left <= next.length / 2) return { layers: [layerOf(at, frame)], dark: 1 - left / (next.length / 2), at }
  if (after && next && next.length > 0 && (next.kind === "dissolve" || next.kind === "wipe") && left <= next.length) {
    const part = 1 - left / next.length
    return { layers: [layerOf(at, frame), { ...layerOf(after, after.start), ...(next.kind === "wipe" ? { wipe: part } : { alpha: part }) }], dark: 0, at }
  }
  return { layers: [layerOf(at, frame)], dark: 0, at }
}

let share = 1
let busyUntil = 0
let drawnOnce = false
const pace = (spent: number) => {
  if (spent > 26) share = Math.max(0.3, share * Math.max(0.5, 26 / spent))
  else if (spent < 12) share = Math.min(1, share * 1.12)
}

export function Stage({ layers, world, dark = 0, sharp = 1280, label, children }: { layers: readonly Layer[]; world: World; dark?: number; sharp?: number; label: string; children?: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const spare = useRef<HTMLCanvasElement | null>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const node = canvas.current
    if (!node) return
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.min(sharp, Math.round((entry!.contentRect.width * Math.min(2, devicePixelRatio)) / 16) * 16)))
    watcher.observe(node)
    return () => watcher.disconnect()
  }, [sharp])
  useEffect(() => {
    const node = canvas.current
    if (!node || !width) return
    const paint = (part: number) => {
      const across = Math.max(160, Math.round((width * part) / 16) * 16)
      if (node.width !== across) {
        node.width = across
        node.height = Math.round((across * 9) / 16)
      }
      for (const layer of layers) {
        if (layer.wipe === undefined) {
          draw(node, layer.picture, world, { ...layer, rate: rate.num }, layer.alpha ?? 1)
          continue
        }
        const other = (spare.current ??= document.createElement("canvas"))
        other.width = node.width
        other.height = node.height
        draw(other, layer.picture, world, { ...layer, rate: rate.num })
        const edge = Math.round(node.width * layer.wipe)
        if (edge > 0) node.getContext("2d")!.drawImage(other, 0, 0, edge, node.height, 0, 0, edge, node.height)
      }
      const pen = node.getContext("2d")!
      if (!layers.length || dark > 0) {
        pen.globalAlpha = layers.length ? dark : 1
        pen.fillStyle = "#000000"
        pen.fillRect(0, 0, node.width, node.height)
        pen.globalAlpha = 1
      }
    }
    let sharpen: ReturnType<typeof setTimeout> | undefined
    let next = 0
    const first = drawnOnce ? undefined : setTimeout(() => (next = requestAnimationFrame(go)), 60)
    if (drawnOnce) next = requestAnimationFrame(go)
    function go() {
      drawnOnce = true
      const used = share
      const from = performance.now()
      paint(used)
      busyUntil = performance.now() + 160
      pace(performance.now() - from)
      if (used < 1) sharpen = setTimeout(() => paint(1), 280)
    }
    return () => {
      cancelAnimationFrame(next)
      clearTimeout(first)
      clearTimeout(sharpen)
    }
  }, [layers, world, dark, width])
  return (
    <>
      <canvas ref={canvas} role="img" aria-label={label} />
      {!canDraw() && <p className="st-nothing">This browser can’t draw 3D.</p>}
      {children}
    </>
  )
}

const cells = 5
const stripKept = new Map<string, Strip>()
const stripKey = (shot: Shot, world: World) => `${pictureKey(shot.picture, world)}-${shot.length}-${isVideo(shot)}`

type Making = { canvas: HTMLCanvasElement; cell: HTMLCanvasElement; done: number }

function startStrip(): Making {
  const canvas = document.createElement("canvas")
  canvas.width = 176 * cells
  canvas.height = 99
  const cell = document.createElement("canvas")
  cell.width = 176
  cell.height = 99
  return { canvas, cell, done: 0 }
}

function drawCell(making: Making, shot: Shot, world: World): Strip | null {
  draw(making.cell, shot.picture, world, { frame: ((making.done + 0.5) / cells) * shot.length, length: shot.length, rate: rate.num, speaking: null, finished: isVideo(shot) })
  making.canvas.getContext("2d")!.drawImage(making.cell, making.done * 176, 0)
  making.done += 1
  return making.done < cells ? null : { src: making.canvas.toDataURL("image/jpeg", 0.8), frames: cells, aspect: 16 / 9, length: shot.length }
}

export function useStrips(shots: readonly Shot[], show: Show): (id: string) => Strip | undefined {
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const last = useRef(new Map<string, Strip>())
  const [, tick] = useState(0)
  useEffect(() => {
    const missing = shots.filter((shot) => !stripKept.has(stripKey(shot, world)))
    let making: Making | null = null
    let timer = setTimeout(next, 220)
    function next() {
      const shot = missing[0]
      if (!shot) return
      if (performance.now() < busyUntil) return void (timer = setTimeout(next, 80))
      making ??= startStrip()
      const strip = drawCell(making, shot, world)
      if (strip) {
        stripKept.set(stripKey(shot, world), strip)
        making = null
        missing.shift()
        tick((n) => n + 1)
      }
      timer = setTimeout(next, 16)
    }
    return () => clearTimeout(timer)
  }, [shots, world])
  for (const shot of shots) {
    const found = stripKept.get(stripKey(shot, world))
    if (found) last.current.set(shot.id, found)
  }
  return (id) => last.current.get(id)
}

export function Still({ shot, world, name }: { shot: Shot; world: World; name: string }) {
  const [src, setSrc] = useState("")
  const key = stripKey(shot, world)
  useEffect(() => {
    const timer = setTimeout(() => {
      const canvas = document.createElement("canvas")
      canvas.width = 480
      canvas.height = 270
      draw(canvas, shot.picture, world, { frame: shot.length * 0.4, length: shot.length, rate: rate.num, speaking: null, finished: isVideo(shot) })
      setSrc(canvas.toDataURL("image/jpeg", 0.84))
    }, 10)
    return () => clearTimeout(timer)
  }, [key])
  return src ? <img className="st-still" src={src} alt={name} /> : <span className="st-still" />
}

export function Portrait({ who, show, wear, close, tall }: { who: string; show: Show; wear?: Picture["people"][number]["wear"]; close?: boolean; tall?: boolean }) {
  const [src, setSrc] = useState("")
  const look = show.look[who]
  useEffect(() => {
    const timer = setTimeout(() => setSrc(portrait(who, worldOf(show), wear, tall ? [420, 640] : close ? [360, 360] : [360, 440], close ? { distance: 1.9, zoom: 78, tilt: 0 } : tall ? { distance: 6.7, zoom: 46, tilt: 2, on: null } : { distance: 2.5, zoom: 58 })), 10)
    return () => clearTimeout(timer)
  }, [who, look, JSON.stringify(wear), close, tall])
  const name = show.characters.find(({ id }) => id === who)?.name ?? who
  return src ? <img src={src} alt={name} /> : <span className="st-blank" />
}

const views: Record<string, { size: [number, number]; view: Parameters<typeof objectPicture>[3] }> = {
  kettle: { size: [640, 480], view: { distance: 0.95, height: 0.38, angle: 24, aim: 0.09, zoom: 52 } },
  "boat hull": { size: [640, 480], view: { distance: 9, height: 2.6, angle: 38, aim: 0.75, zoom: 46 } },
  lighthouse: { size: [640, 480], view: { distance: 26, height: 5, angle: 12, aim: 3.6, zoom: 46 } },
}

export function assetSource(asset: Asset, parts: Readonly<Record<string, string>>): string {
  const all = Object.fromEntries(asset.parts.map(({ key }) => [key, parts[key]!]))
  const key = `${asset.draws}-${JSON.stringify(all)}`
  if (asset.draws && Object.hasOwn(views, asset.draws)) {
    const { size, view } = views[asset.draws]!
    const build = asset.draws === "kettle" ? () => buildKettle(parts["kettle.colour"]!) : asset.draws === "lighthouse" ? () => buildLighthouse(parts["lighthouse.light"]!) : () => {
      const one = buildBoat(parts["boat.hull"]!)
      one.position.y = 0.3
      return one
    }
    return objectPicture(build, key, size, view)
  }
  return placeSource(asset.draws as Picture["set"], parts, key)
}

const placesKept = new Map<string, string>()
function placeSource(set: Picture["set"], parts: Readonly<Record<string, string>>, key: string) {
  const found = placesKept.get(key)
  if (found) return found
  const canvas = document.createElement("canvas")
  canvas.width = 960
  canvas.height = 540
  const cameras: Partial<Record<Picture["set"], Picture["camera"]>> = { kitchen: { angle: -10, tilt: 8, distance: 4.4, zoom: 27, on: null, move: "still" }, pier: { angle: 14, tilt: 6, distance: 6.4, zoom: 30, on: null, move: "still" }, "radio room": { angle: 14, tilt: 8, distance: 3.8, zoom: 26, on: null, move: "still" } }
  draw(canvas, { set, hour: set === "radio room" ? "dusk" : "night", people: [], camera: cameras[set] ?? cameras.kitchen!, grade: { warmth: 0, contrast: 0, style: "film" } }, { looks: {}, parts }, { frame: 30, length: 60, rate: 24, speaking: null, finished: false })
  const url = canvas.toDataURL("image/jpeg", 0.86)
  placesKept.set(key, url)
  return url
}

export function AssetPicture({ asset, show, parts = show.parts }: { asset: Asset; show: Show; parts?: Readonly<Record<string, string>> }) {
  const [src, setSrc] = useState("")
  const used = JSON.stringify(asset.parts.map(({ key }) => parts[key]))
  useEffect(() => {
    if (!asset.draws) return
    const timer = setTimeout(() => setSrc(assetSource(asset, parts)), 10)
    return () => clearTimeout(timer)
  }, [asset.id, used])
  if (!asset.draws) return <span className="st-blank" />
  return src ? <img src={src} alt={asset.name} /> : <span className="st-blank" />
}

export const playedAim = aimAt
