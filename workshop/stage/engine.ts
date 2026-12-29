import * as T from "three"
import { aimAt } from "../../src/studio/model/camera-recording.ts"
import { figure, type Figure } from "./figure.ts"
import { makeGrade } from "./grade.ts"
import { buildSet, partsOf, type Place } from "./sets.ts"
import type { Camera, Picture, World } from "./types.ts"

type Built = { scene: T.Scene; place: Place; figures: Map<string, Figure>; key: string }

const reach: [number, number] = [0.08, 90]
const lens = new T.PerspectiveCamera(30, 16 / 9, ...reach)
const eye = new T.Vector3()
const aim = new T.Vector3()
const spare = new T.Vector3()

let renderer: T.WebGLRenderer | null | undefined
let target: T.WebGLRenderTarget
let grade: ReturnType<typeof makeGrade>

function start() {
  if (renderer !== undefined) return renderer
  try {
    renderer = new T.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" })
  } catch {
    renderer = null
    return renderer
  }
  renderer.setPixelRatio(1)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.NoToneMapping
  renderer.outputColorSpace = T.LinearSRGBColorSpace
  target = new T.WebGLRenderTarget(16, 9, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(16, 9) })
  grade = makeGrade()
  return renderer
}

export const canDraw = () => start() !== null

const kept = new Map<string, Built>()

const wearKey = (picture: Picture, world: World) => picture.people.map(({ who, wear, mood, holds }) => [who, world.looks[who], wear, mood, holds])
const setKey = (picture: Picture, world: World) => partsOf[picture.set].map((part) => world.parts[part])

function stage(picture: Picture, world: World): Built {
  const key = JSON.stringify([picture.set, picture.hour, setKey(picture, world), wearKey(picture, world)])
  const found = kept.get(key)
  if (found) {
    kept.delete(key)
    kept.set(key, found)
    return found
  }
  const scene = new T.Scene()
  const place = buildSet(picture.set, picture.hour, world.parts)
  scene.background = new T.Color(place.back)
  if (place.fog) scene.fog = new T.Fog(...place.fog)
  scene.add(place.group)
  const figures = new Map<string, Figure>()
  for (const person of picture.people) {
    const look = world.looks[person.who]
    if (!look) continue
    const one = figure(look, person)
    figures.set(person.who, one)
    scene.add(one.root)
  }
  const built = { scene, place, figures, key }
  kept.set(key, built)
  if (kept.size > 14) {
    const [oldest, old] = kept.entries().next().value!
    kept.delete(oldest)
    old.scene.traverse((one) => one instanceof T.Mesh && one.geometry.dispose())
  }
  return built
}

const moves: Record<Camera["move"], { angle: number; tilt: number; closer: number; rise: number }> = {
  still: { angle: 0, tilt: 0, closer: 1, rise: 0 },
  "push in": { angle: 0, tilt: 0, closer: 0.78, rise: 0 },
  "pull out": { angle: 0, tilt: 0, closer: 1.3, rise: 0 },
  "drift left": { angle: -16, tilt: 0, closer: 1, rise: 0 },
  "drift right": { angle: 16, tilt: 0, closer: 1, rise: 0 },
  rise: { angle: 4, tilt: 12, closer: 1.08, rise: 0.15 },
  recorded: { angle: 0, tilt: 0, closer: 1, rise: 0 },
}

export function cameraAt(camera: Camera, frame: number, length: number): { angle: number; tilt: number; zoom: number; distance: number; rise: number } {
  if (camera.move === "recorded" && camera.samples?.length) return { ...aimAt(camera.samples, frame), distance: camera.distance, rise: 0 }
  const part = length > 1 ? Math.min(1, Math.max(0, frame / (length - 1))) : 0
  const eased = part * part * (3 - 2 * part) * 0.6 + part * 0.4
  const by = moves[camera.move]
  return { angle: camera.angle + by.angle * eased, tilt: camera.tilt + by.tilt * eased, zoom: camera.zoom, distance: camera.distance * (1 + (by.closer - 1) * eased), rise: by.rise * eased }
}

export type Draw = { frame: number; length: number; rate: number; speaking: string | null; finished: boolean; offset?: number }

const radians = Math.PI / 180

export function draw(out: HTMLCanvasElement, picture: Picture, world: World, { frame, length, rate, speaking, finished, offset = 0 }: Draw, alpha = 1): boolean {
  const gl = start()
  const pen = out.getContext("2d")
  if (!gl || !pen || !out.width) return false
  const seconds = offset + frame / rate
  const { scene, place, figures } = stage(picture, world)
  const heads = new Map<string, T.Vector3>()
  for (const person of picture.people) {
    const one = figures.get(person.who)
    if (!one) continue
    const step = person.pose === "walk" ? (frame / rate) * 0.62 : 0
    const turn = person.turn * radians
    one.root.position.set(person.x + Math.sin(turn) * step, 0, person.z + Math.cos(turn) * step)
    one.root.rotation.y = turn
    heads.set(person.who, new T.Vector3(one.root.position.x, one.look.height * (person.pose === "sit" || person.pose === "head in hands" ? 0.68 : 0.925), one.root.position.z))
  }
  for (const person of picture.people) {
    const to = person.facing && person.facing !== "camera" ? heads.get(person.facing) : null
    figures.get(person.who)?.act(person.pose, seconds + picture.people.indexOf(person) * 1.7, speaking === person.who ? 1 : 0, to ?? (person.facing === "camera" ? eye : null))
  }
  const at = cameraAt(picture.camera, frame, length)
  const on = picture.camera.on ? figures.get(picture.camera.on) : null
  if (on) {
    on.headAt(aim)
    const wide = at.distance * (24 / at.zoom)
    aim.y -= Math.min(0.62, Math.max(0.015, wide * 0.14 - 0.06))
  } else {
    aim.set(0, 0, 0)
    for (const head of heads.values()) aim.add(head)
    aim.multiplyScalar(1 / Math.max(1, heads.size))
    aim.y = heads.size ? aim.y - 0.4 : 1
  }
  aim.y += at.rise
  const flat = Math.cos(at.tilt * radians) * at.distance
  eye.set(aim.x + Math.sin(at.angle * radians) * flat, Math.max(0.16, aim.y + Math.sin(at.tilt * radians) * at.distance), aim.z + Math.cos(at.angle * radians) * flat)
  lens.position.copy(eye)
  lens.aspect = out.width / out.height
  lens.fov = 2 * Math.atan(20.25 / (2 * at.zoom)) * (180 / Math.PI)
  lens.updateProjectionMatrix()
  lens.lookAt(aim)
  if (picture.set === "boat") lens.rotation.z += Math.sin(seconds * 0.8) * 0.014
  place.tick(seconds)

  if (target.width !== out.width || target.height !== out.height) {
    target.setSize(out.width, out.height)
    gl.setSize(out.width, out.height, false)
  }
  gl.setRenderTarget(target)
  gl.render(scene, lens)
  gl.setRenderTarget(null)
  const { uniforms } = grade
  uniforms.picture.value = target.texture
  uniforms.depth.value = target.depthTexture
  uniforms.size.value.set(out.width, out.height)
  uniforms.reach.value.set(...reach)
  uniforms.focus.value = on ? spare.copy(aim).distanceTo(eye) : at.distance
  uniforms.warmth.value = picture.grade.warmth / 50
  uniforms.contrast.value = picture.grade.contrast / 60
  uniforms.style.value = grade.styleOf(picture.grade.style)
  uniforms.finished.value = finished ? 1 : 0
  uniforms.seconds.value = Math.floor(seconds * 24) % 97
  gl.render(grade.scene, grade.camera)
  pen.globalAlpha = alpha
  pen.drawImage(gl.domElement, 0, 0)
  pen.globalAlpha = 1
  return true
}

const portraits = new Map<string, string>()
export function portrait(who: string, world: World, wear: Picture["people"][number]["wear"], size: [number, number] = [240, 300], camera: Partial<Camera> = {}, more: Partial<Picture["people"][number]> = {}): string {
  const key = JSON.stringify([world.looks[who], wear, size, camera, more])
  const found = portraits.get(key)
  if (found) return found
  const canvas = document.createElement("canvas")
  ;[canvas.width, canvas.height] = size
  const picture: Picture = { set: "studio", hour: "day", people: [{ who, x: 0, z: 0, turn: 14, pose: "stand", mood: "calm", facing: null, ...more, wear }], camera: { angle: 0, tilt: 1, distance: 2.4, zoom: 62, on: who, move: "still", ...camera }, grade: { warmth: 0, contrast: 0, style: "film" } }
  draw(canvas, picture, world, { frame: 0, length: 1, rate: 24, speaking: null, finished: false })
  const url = canvas.toDataURL("image/jpeg", 0.86)
  portraits.set(key, url)
  return url
}

export const pictureKey = (picture: Picture, world: World) => JSON.stringify([picture, setKey(picture, world), picture.people.map(({ who }) => world.looks[who])])

const objects = new Map<string, string>()
export function objectPicture(build: () => T.Object3D, key: string, size: [number, number], view: { distance: number; height: number; angle: number; aim: number; zoom: number }): string {
  const found = objects.get(key)
  if (found) return found
  const gl = start()
  if (!gl) return ""
  const canvas = document.createElement("canvas")
  ;[canvas.width, canvas.height] = size
  const picture: Picture = { set: "studio", hour: "day", people: [], camera: { angle: 0, tilt: 0, distance: 4, zoom: 40, on: null, move: "still" }, grade: { warmth: 0, contrast: 0, style: "film" } }
  const { scene, place } = stage(picture, { looks: {}, parts: {} })
  const one = build()
  one.traverse((part) => part instanceof T.Mesh && (part.castShadow = part.receiveShadow = true))
  scene.add(one)
  const angle = view.angle * radians
  lens.position.set(Math.sin(angle) * view.distance, view.height, Math.cos(angle) * view.distance)
  lens.aspect = size[0] / size[1]
  lens.fov = 2 * Math.atan(20.25 / (2 * view.zoom)) * (180 / Math.PI)
  lens.updateProjectionMatrix()
  lens.lookAt(0, view.aim, 0)
  place.tick(0)
  const fog = scene.fog
  scene.fog = null
  target.setSize(...size)
  gl.setSize(...size, false)
  gl.setRenderTarget(target)
  gl.render(scene, lens)
  gl.setRenderTarget(null)
  const { uniforms } = grade
  uniforms.picture.value = target.texture
  uniforms.depth.value = target.depthTexture
  uniforms.size.value.set(...size)
  uniforms.warmth.value = uniforms.contrast.value = uniforms.style.value = uniforms.finished.value = 0
  gl.render(grade.scene, grade.camera)
  canvas.getContext("2d")!.drawImage(gl.domElement, 0, 0)
  scene.fog = fog
  scene.remove(one)
  const url = canvas.toDataURL("image/jpeg", 0.88)
  objects.set(key, url)
  return url
}
