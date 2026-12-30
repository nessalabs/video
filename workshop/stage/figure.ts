import * as T from "three"
import { ball, box, limb, matte, mesh, noise, tube, turned } from "./shapes.ts"
import type { Look, Mood, Pose, Standing, Wear } from "./types.ts"

type Joint = "body" | "waist" | "neck" | "armL" | "armR" | "elbowL" | "elbowR" | "legL" | "legR" | "kneeL" | "kneeR"
type Bend = Partial<Record<Joint, [number, number, number]>> & { drop?: number }

const poses: Record<Pose, Bend> = {
  stand: { armL: [0.04, 0, 0.1], armR: [0.02, 0, -0.1], elbowL: [-0.18, 0, 0], elbowR: [-0.24, 0, 0], legL: [0, 0, 0.03], legR: [0.04, 0, -0.03] },
  "arms crossed": { waist: [-0.03, 0, 0], armL: [-0.52, 0, 0.12], armR: [-0.62, 0, -0.12], elbowL: [-0.75, 0, -1.5], elbowR: [-0.55, 0, 1.42], legL: [0, 0, 0.05], legR: [0.05, 0, -0.04] },
  "hands in pockets": { waist: [-0.03, 0, 0], armL: [0.24, 0, 0.24], armR: [0.24, 0, -0.24], elbowL: [-0.62, 0, -0.3], elbowR: [-0.62, 0, 0.3], legL: [0, 0, 0.04], legR: [0.03, 0, -0.04] },
  lean: { waist: [0.3, 0, 0], neck: [-0.18, 0, 0], armL: [-0.72, 0, 0.18], armR: [-0.72, 0, -0.18], elbowL: [-0.12, 0, 0], elbowR: [-0.12, 0, 0], legL: [0.02, 0, 0.05], legR: [0.18, 0, -0.05], kneeR: [0.15, 0, 0] },
  sit: { drop: 0.42, waist: [0.06, 0, 0], armL: [-0.5, 0, 0.1], armR: [-0.56, 0, -0.1], elbowL: [-1.0, 0, -0.35], elbowR: [-1.05, 0, 0.35], legL: [-1.5, 0, 0.1], legR: [-1.5, 0, -0.1], kneeL: [1.5, 0, 0], kneeR: [1.42, 0, 0] },
  point: { waist: [0, -0.12, 0], armL: [0.04, 0, 0.1], armR: [-1.52, 0, -0.08], elbowL: [-0.2, 0, 0], elbowR: [-0.06, 0, 0], legL: [-0.06, 0, 0.04], legR: [0.08, 0, -0.04] },
  "hold up": { waist: [0, 0.08, 0], armL: [0.04, 0, 0.1], armR: [-1.2, 0, -0.18], elbowL: [-0.22, 0, 0], elbowR: [-0.72, 0, 0], legL: [-0.05, 0, 0.04], legR: [0.08, 0, -0.04] },
  radio: { waist: [0.1, 0, 0], neck: [0.08, 0, 0], armL: [-0.62, 0, 0.16], armR: [-0.66, 0, -0.22], elbowL: [-0.85, 0, -0.2], elbowR: [-2.02, 0, 0.25], legL: [0, 0, 0.04], legR: [0, 0, -0.04] },
  walk: { waist: [0.05, 0, 0] },
  "look away": { waist: [0, 0.22, 0], neck: [0.06, 0.75, 0], armL: [0.04, 0, 0.1], armR: [0.02, 0, -0.1], elbowL: [-0.2, 0, 0], elbowR: [-0.24, 0, 0], legL: [0, 0, 0.03], legR: [0.04, 0, -0.03] },
  "head in hands": { drop: 0.42, waist: [0.42, 0, 0], neck: [0.42, 0, 0], armL: [-0.98, 0, 0.06], armR: [-0.98, 0, -0.06], elbowL: [-1.95, 0, -0.1], elbowR: [-1.95, 0, 0.1], legL: [-1.5, 0, 0.12], legR: [-1.5, 0, -0.12], kneeL: [1.5, 0, 0], kneeR: [1.5, 0, 0] },
}

const moods: Record<Mood, { inner: number; lift: number; lid: number; smile: number; open: number; bow: number }> = {
  calm: { inner: 0, lift: 0, lid: 0.22, smile: 0.1, open: 0, bow: 0 },
  warm: { inner: 0.04, lift: 0.003, lid: 0.34, smile: 1, open: 0, bow: 0 },
  worried: { inner: 0.42, lift: 0.004, lid: 0.14, smile: -0.6, open: 0.1, bow: 0.06 },
  angry: { inner: -0.45, lift: -0.006, lid: 0.32, smile: -0.7, open: 0, bow: 0.05 },
  sad: { inner: 0.38, lift: 0, lid: 0.42, smile: -0.9, open: 0, bow: 0.2 },
  surprised: { inner: 0.08, lift: 0.012, lid: -0.05, smile: -0.1, open: 0.7, bow: -0.04 },
  tired: { inner: 0.16, lift: -0.002, lid: 0.55, smile: -0.35, open: 0, bow: 0.14 },
}

const bump = (x: number, y: number, z: number, at: readonly [number, number, number], wide: number) => Math.exp(-((x - at[0]) ** 2 + (y - at[1]) ** 2 + (z - at[2]) ** 2) / (wide * wide))
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function skull(x: number, y: number, z: number): [number, number, number] {
  const low = smooth(0.1, -1, y)
  let px = x * 0.0765 * (1 - low * 0.36)
  let py = y * 0.114
  let pz = z * 0.096 + (z < 0 ? -0.004 : 0)
  if (z > 0) pz -= 0.012 * smooth(0.3, 1, z) * (1 - low * 0.2)
  pz += low * 0.012 * smooth(-0.1, 0.6, z)
  if (z > 0.2) {
    const front = smooth(0.2, 0.75, z)
    const eye = bump(px, py, 0, [0.031, 0.012, 0], 0.016) + bump(px, py, 0, [-0.031, 0.012, 0], 0.016)
    pz -= eye * 0.011 * front
    pz += bump(px, py * 0.6, 0, [0, -0.007, 0], 0.0105) * 0.012 * front
    pz += bump(px * 0.8, py, 0, [0, -0.027, 0], 0.0115) * 0.017 * front
    pz += bump(px * 0.7, py, 0, [0, -0.056, 0], 0.012) * 0.006 * front
    pz += bump(px, py, 0, [0, -0.095, 0], 0.02) * 0.007 * front
    pz += (bump(px, py, 0, [0.046, -0.016, 0], 0.02) + bump(px, py, 0, [-0.046, -0.016, 0], 0.02)) * 0.005 * front
    pz += bump(px * 0.45, py, 0, [0, 0.032, 0], 0.013) * 0.005 * front
  }
  return [px, py, pz]
}

function onSkin(px: number, py: number): number {
  let [x, y, z] = [px / 0.0765, py / 0.114, 0.9]
  for (let i = 0; i < 24; i++) {
    z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
    const [ax, ay] = skull(x, y, z)
    x += (px - ax) / 0.085
    y += (py - ay) / 0.114
  }
  return skull(x, y, z)[2]
}

function shell(place: (x: number, y: number, z: number) => [number, number, number], fine = 56) {
  const geometry = new T.SphereGeometry(1, fine, Math.round(fine * 0.75))
  const at = geometry.attributes.position!
  for (let i = 0; i < at.count; i++) at.setXYZ(i, ...place(at.getX(i), at.getY(i), at.getZ(i)))
  geometry.computeVertexNormals()
  return geometry
}

function hair(look: Look, covered: boolean) {
  const group = new T.Group()
  const material = matte(look.hairColour, { rough: 0.62 })
  const thick = { cropped: 0.004, short: 0.014, bob: 0.018, long: 0.016, tied: 0.01, bun: 0.01 }[look.hair] * (covered ? 0.4 : 1)
  const down = { cropped: -0.1, short: -0.2, bob: -1.15, long: -1.15, tied: -0.25, bun: -0.25 }[look.hair]
  group.add(
    mesh(
      shell((x, y, z) => {
        const [px, py, pz] = skull(x, y, z)
        const around = Math.atan2(x, z)
        const line = 0.62 - Math.abs(around) * 0.16 + (look.hair === "bob" || look.hair === "long" ? -0.08 * Math.sin(around * 1.5) : 0)
        const face = smooth(line - 0.12, line + 0.05, y)
        const side = smooth(0.95, 1.35, Math.abs(around))
        const keep = Math.max(face, side * smooth(down - 0.25, down + 0.1, y))
        const lock = (noise(Math.round(around * 16), 1) - 0.5) * 0.35 + Math.sin(around * 26 + y * 3) * 0.12
        const grow = (thick * (1 + lock) * (0.75 + 0.5 * smooth(-0.2, 0.9, y)) + 0.0025) * keep - 0.012 * (1 - keep)
        const long = 1 + grow / 0.09
        return [px * long, py * (1 + grow / 0.114), pz * long]
      }, 72),
      material,
    ),
  )
  if (look.hair === "bob" || look.hair === "long") {
    const length = look.hair === "bob" ? 0.1 : 0.24
    const curtain = new T.CylinderGeometry(0.082, look.hair === "bob" ? 0.094 : 0.105, length, 40, 8, true, Math.PI * 0.36, Math.PI * 1.28)
    const at = curtain.attributes.position!
    for (let i = 0; i < at.count; i++) {
      const a = Math.atan2(at.getX(i), at.getZ(i))
      const wave = 1 + (noise(Math.round(a * 14), 5) - 0.5) * 0.1
      const low = 0.5 - at.getY(i) / length
      at.setXYZ(i, at.getX(i) * wave * (1 - low * low * (look.hair === "bob" ? 0.1 : -0.1)), at.getY(i) + (noise(Math.round(a * 14), 2) - 0.5) * 0.012 * low, at.getZ(i) * 1.12 * wave - 0.004)
    }
    curtain.computeVertexNormals()
    group.add(mesh(curtain, matte(look.hairColour, { rough: 0.62, side: T.DoubleSide }), 0, -0.02 - length / 2 + 0.035, 0))
  }
  if (look.hair === "tied" && !covered) {
    const tail = limb(0.022, 0.034, 0.008, 0.24, material)
    tail.position.set(0, 0.028, -0.108)
    tail.rotation.x = 0.28
    group.add(tail, tube(0.019, 0.019, 0.016, matte("#26211f"), 0, 0.02, -0.108))
  }
  if (look.hair === "bun" && !covered) group.add(ball(0.04, material, 0, 0.07, -0.098))
  if (look.beard > 0)
    group.add(
      mesh(
        shell((x, y, z) => {
          const [px, py, pz] = skull(x, y, z)
          const mouth = bump(px * 0.75, py, 0, [0, -0.056, 0], 0.012)
          const on = smooth(-0.12, -0.42, y + Math.abs(x) * -0.28) * smooth(-0.35, 0.05, z) * (1 - Math.min(1, mouth * 1.6))
          const grow = (0.004 + 0.016 * look.beard * smooth(-0.3, -1, y)) * on * (1 + (noise(Math.round(x * 24), Math.round(y * 24)) - 0.5) * 0.4) - 0.008 * (1 - on)
          return [px * (1 + grow / 0.08), py * (1 + grow / 0.1), pz * (1 + grow / 0.09)]
        }, 64),
        material,
      ),
    )
  return group
}

function mouthShape(smile: number) {
  const across = 0.0205
  const curve = new T.CatmullRomCurve3([-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map((x) => new T.Vector3(x * across, x * x * 0.0062 * smile, onSkin(x * across, -0.056 + x * x * 0.0062 * smile) + 0.0004)))
  return new T.TubeGeometry(curve, 18, 0.0026, 6)
}

function face(look: Look, mood: Mood) {
  const group = new T.Group()
  const { inner, lift, lid, smile } = moods[mood]
  const white = matte("#e9e4dc", { rough: 0.35 })
  const iris = matte("#2b2320", { rough: 0.15 })
  const skin = matte(look.skin, { rough: 0.62 })
  const eyes: T.Object3D[] = []
  for (const side of [1, -1]) {
    const eye = new T.Group()
    eye.position.set(0.0305 * side, 0.0115, onSkin(0.0305, 0.0115) - 0.0092)
    const turn = new T.Group()
    turn.add(ball(0.0142, white), ball(0.0084, iris, 0, 0, 0.0074), ball(0.0016, matte("#ffffff", { glow: 0.8 }), 0.003, 0.0035, 0.0148))
    eye.add(turn)
    eyes.push(turn)
    const cover = new T.Mesh(new T.SphereGeometry(0.0154, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), skin)
    cover.rotation.x = lid - 0.5
    eye.scale.set(1.12, 0.92, 1)
    const under = new T.Mesh(new T.SphereGeometry(0.0149, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), skin)
    under.rotation.x = Math.PI - 0.5
    eye.add(cover, under)
    const lash = mesh(new T.TorusGeometry(0.0155, 0.0011, 5, 16, Math.PI * 0.7), matte("#1b1512"))
    lash.rotation.set(Math.PI / 2 + lid - 0.5, 0, Math.PI * 0.15)
    eye.add(lash)
    const brow = limb(0.0022, 0.0031, 0.0012, 0.03, matte(look.hairColour, { rough: 0.8 }))
    const height = 0.0365 + lift + (inner > 0 ? inner * 0.012 : inner * 0.01)
    brow.position.set(0.0155 * side, height, onSkin(0.0155, height) + 0.0008)
    brow.rotation.set(0, side * 0.36, side * (Math.PI / 2 - inner * 0.75 + 0.1))
    group.add(eye, brow)
    const ear = mesh(shell((x, y, z) => [x * 0.007, y * 0.029, z * 0.017], 16), skin, 0.0765 * side, 0.002, -0.006)
    ear.rotation.y = side * 0.35
    group.add(ear)
  }
  const lips = new T.Color(look.skin).lerp(new T.Color("#8a3330"), 0.5)
  const mouth = mesh(mouthShape(smile), matte(`#${lips.getHexString()}`, { rough: 0.5 }), 0, -0.056, 0)
  const gap = mesh(new T.SphereGeometry(1, 16, 10), matte("#2a0f0d", { rough: 0.9 }), 0, -0.0565, onSkin(0, -0.056) - 0.0012)
  gap.scale.set(0.0125, 0.0001, 0.0035)
  group.add(mouth, gap)
  return { group, eyes, gap, mouth }
}

function glasses(broken: boolean) {
  const group = new T.Group()
  const wire = matte("#2a2624", { rough: 0.35, metal: 0.6 })
  for (const side of [1, -1]) {
    group.add(mesh(new T.TorusGeometry(0.0205, 0.0014, 8, 28), wire, 0.0295 * side, 0.01, 0.0955))
    const arm = tube(0.0011, 0.0011, 0.1, wire, 0.066 * side, 0.013, 0.048)
    arm.rotation.set(Math.PI / 2, 0, side * 0.24)
    group.add(arm)
  }
  group.add(box(0.017, 0.0022, 0.0022, wire, 0, 0.014, 0.0975))
  if (broken) {
    const tape = box(0.014, 0.0095, 0.0075, matte("#e8e2d2"), 0, 0.014, 0.0975)
    const crack = (x: number, y: number, turn: number, long: number) => {
      const line = box(long, 0.0011, 0.0008, matte("#f4f4f4", { glow: 0.25 }), 0.0295 + x, 0.01 + y, 0.0965)
      line.rotation.z = turn
      return line
    }
    group.add(tape, crack(0, 0, 0.8, 0.034), crack(0.004, 0.005, -0.5, 0.026), crack(-0.006, -0.004, 1.9, 0.022))
    group.rotation.z = -0.075
  }
  return group
}

export type Figure = { root: T.Group; look: Look; act: (pose: Pose, seconds: number, speaking: number, gaze: T.Vector3 | null) => void; headAt: (out: T.Vector3) => T.Vector3 }

export function figure(look: Look, standing: Pick<Standing, "wear" | "mood" | "holds">): Figure {
  const wear: Wear = { ...look.wear, ...standing.wear }
  const tall = look.height / 1.75
  const wide = look.build
  const skin = matte(look.skin, { rough: 0.62 })
  const cloth = matte(wear.topColour, { rough: wear.top === "raincoat" ? 0.36 : 0.92 })
  const legs = matte(wear.legsColour, { rough: 0.95 })
  const shoes = matte(wear.shoesColour, { rough: 0.6 })
  const long = wear.top === "coat" || wear.top === "raincoat"
  const loose = long ? 1.14 : wear.top === "jumper" ? 1.08 : 1

  const root = new T.Group()
  root.scale.setScalar(tall)
  const joints = {} as Record<Joint, T.Group>
  const joint = (name: Joint, parent: T.Object3D, x: number, y: number, z = 0) => {
    const group = new T.Group()
    group.position.set(x, y, z)
    parent.add(group)
    joints[name] = group
    return group
  }

  const body = joint("body", root, 0, 0.93)
  const waist = joint("waist", body, 0, 0.04)
  const hips = turned([[0.02, -0.12], [0.13, -0.1], [0.16, 0], [0.142, 0.12], [0.02, 0.14]], long ? cloth : legs)
  hips.scale.set(wide, 1, 0.7 * wide)
  body.add(hips)

  const chest = turned([[0.02, long ? -0.16 : -0.06], [long ? 0.158 : 0.146, long ? -0.15 : -0.05], [0.138, 0.06], [0.156, 0.2], [0.182, 0.33], [0.166, 0.42], [0.1, 0.475], [0.056, 0.5], [0.01, 0.505]].map(([r, y]): [number, number] => [r! * loose, y!]), cloth)
  chest.scale.set(wide, 1, 0.64 * wide)
  const yoke = mesh(shell((x, y, z) => [x * 0.205 * wide, y * (0.085 - Math.abs(x) * 0.014) - x * x * 0.03, z * 0.088 * wide * loose], 40), cloth, 0, 0.392, -0.004)
  waist.add(chest, yoke)
  if (long) {
    const skirt = new T.CylinderGeometry(0.17 * wide, 0.225 * wide, 0.52, 40, 6, true)
    const at = skirt.attributes.position!
    for (let i = 0; i < at.count; i++) {
      const a = Math.atan2(at.getX(i), at.getZ(i))
      const low = 0.5 - at.getY(i) / 0.52
      const fold = 1 + Math.sin(a * 7 + 1) * 0.035 * low
      at.setXYZ(i, at.getX(i) * fold, at.getY(i), at.getZ(i) * 0.72 * fold)
    }
    skirt.computeVertexNormals()
    body.add(mesh(skirt, matte(wear.topColour, { rough: wear.top === "raincoat" ? 0.36 : 0.92, side: T.DoubleSide }), 0, -0.2, 0))
    const seam = box(0.006, 0.86, 0.004, matte(`#${new T.Color(wear.topColour).multiplyScalar(0.5).getHexString()}`), 0, 0.03, 0.137 * wide)
    seam.rotation.x = -0.02
    waist.add(seam)
    for (let i = 0; i < 4; i++) waist.add(ball(0.008, matte("#d8c9a4", { metal: 0.5, rough: 0.4 }), 0.022, 0.34 - i * 0.12, 0.128 * wide))
  }
  const collar = turned(wear.top === "jumper" ? [[0.066, 0.44], [0.07, 0.47], [0.064, 0.505], [0.055, 0.51]] : [[0.088, 0.445], [0.083, 0.48], [0.08, 0.525], [0.066, 0.53]], cloth)
  collar.scale.set(1, 1, 0.95)
  waist.add(collar)
  if (wear.top === "raincoat" && !wear.extras.includes("hood up")) {
    const hood = mesh(new T.TorusGeometry(0.086, 0.034, 12, 28, Math.PI * 1.3), cloth, 0, 0.46, -0.02)
    hood.rotation.set(Math.PI / 2, 0, -Math.PI * 0.15 + Math.PI)
    waist.add(hood)
  }
  if (wear.extras.includes("scarf")) {
    const wool = matte(wear.scarfColour, { rough: 1 })
    for (const [r, y, tilt] of [[0.074, 0.49, 0.1], [0.079, 0.462, -0.12]] as const) {
      const ring = mesh(new T.TorusGeometry(r, 0.024, 12, 32), wool, 0, y, 0.004)
      ring.rotation.x = Math.PI / 2 + tilt
      waist.add(ring)
    }
    const end = box(0.062, 0.24, 0.018, wool, 0.052, 0.335, 0.139 * wide)
    end.rotation.set(-0.2, 0.18, 0.06)
    waist.add(end)
  }

  const neck = joint("neck", waist, 0, 0.475)
  const throat = limb(0.045, 0.043, 0.052, 0.1, skin)
  throat.position.y = 0.075
  neck.add(throat)
  const head = new T.Group()
  head.position.set(0, 0.168, 0.014)
  neck.add(head)
  head.add(mesh(shell(skull, 72), skin))
  const covered = wear.extras.includes("cap") || wear.extras.includes("hood up")
  head.add(hair(look, covered))
  const parts = face(look, standing.mood)
  head.add(parts.group)
  if (wear.extras.includes("glasses") || wear.extras.includes("broken glasses")) head.add(glasses(wear.extras.includes("broken glasses")))
  if (wear.extras.includes("cap")) {
    const felt = matte("#1d242e", { rough: 0.95 })
    const crown = turned([[0.09, 0.03], [0.094, 0.062], [0.108, 0.088], [0.1, 0.112], [0.04, 0.123], [0.001, 0.125]], felt)
    crown.scale.z = 1.14
    const peak = mesh(new T.CylinderGeometry(0.076, 0.082, 0.006, 32, 1, false, -Math.PI / 2, Math.PI), matte("#0f1216", { rough: 0.35 }), 0, 0.045, 0.062)
    peak.rotation.x = 0.24
    head.add(crown, peak)
  }
  if (wear.extras.includes("hood up")) {
    const hood = shell((x, y, z) => {
      const open = smooth(0.42, 0.66, z) * smooth(0.92, 0.6, Math.abs(y - 0.02))
      return [x * 0.114, y * 0.146 - 0.006, z * 0.128 - 0.012 - open * 0.21]
    }, 56)
    head.add(mesh(hood, matte(wear.topColour, { rough: 0.36, side: T.DoubleSide })))
  }

  for (const [name, side] of [["L", 1], ["R", -1]] as const) {
    const arm = joint(`arm${name}`, waist, 0.17 * wide * side, 0.366)
    const sleeve = limb(0.054 * loose * wide, 0.051 * loose, 0.044 * loose, 0.27, cloth)
    arm.add(sleeve)
    const elbow = joint(`elbow${name}`, arm, 0, -0.27)
    const fore = limb(0.043 * loose, 0.04 * loose, 0.034 * loose, 0.215, cloth)
    elbow.add(fore, tube(0.036 * loose, 0.036 * loose, 0.02, cloth, 0, -0.226, 0))
    const hand = new T.Group()
    hand.position.y = -0.245
    const palm = mesh(shell((x, y, z) => [x * 0.019, y * 0.046 - 0.032, z * 0.036], 20), skin)
    hand.add(palm)
    for (let i = 0; i < 4; i++) {
      const finger = limb(0.0088, 0.0083, 0.0068, 0.056, skin)
      finger.position.set(0, -0.066, 0.024 - i * 0.0162)
      finger.rotation.set(0, 0, -side * 0.28)
      hand.add(finger)
    }
    const thumb = limb(0.0098, 0.009, 0.0075, 0.044, skin)
    thumb.position.set(0, -0.022, 0.032)
    thumb.rotation.x = -0.65
    hand.add(thumb)
    elbow.add(hand)
    if (name === "R" && standing.holds) hand.add(held(standing.holds))

    const leg = joint(`leg${name}`, body, 0.082 * wide * side, -0.05)
    leg.add(limb(0.082 * wide, 0.07 * wide, 0.054, 0.4, legs))
    const knee = joint(`knee${name}`, leg, 0, -0.4)
    knee.add(limb(0.054, 0.053, 0.043, 0.37, legs))
    const shoe = mesh(shell((x, y, z) => [x * (0.041 + 0.006 * z), Math.max(-0.035, y * (z > 0 ? 0.034 : 0.052)), z * 0.122 + 0.036], 28), shoes, 0, -0.415, 0)
    knee.add(shoe, box(0.082, 0.018, 0.232, matte("#17130f"), 0, -0.45, 0.036))
  }

  const scratch = new T.Vector3()
  const headAt = (out: T.Vector3) => head.getWorldPosition(out)
  const act = (pose: Pose, seconds: number, speaking: number, gaze: T.Vector3 | null) => {
    const bend = poses[pose]
    for (const [name, group] of Object.entries(joints) as [Joint, T.Group][]) group.rotation.set(...(bend[name] ?? [0, 0, 0]))
    body.position.y = 0.93 - (bend.drop ?? 0)
    if (pose === "walk") {
      const beat = seconds * 5.2
      joints.legL.rotation.x = Math.sin(beat) * -0.48
      joints.legR.rotation.x = Math.sin(beat) * 0.48
      joints.kneeL.rotation.x = Math.max(0, Math.cos(beat)) * 0.72 + 0.06
      joints.kneeR.rotation.x = Math.max(0, -Math.cos(beat)) * 0.72 + 0.06
      joints.armL.rotation.set(Math.sin(beat) * 0.4, 0, 0.09)
      joints.armR.rotation.set(Math.sin(beat) * -0.4, 0, -0.09)
      joints.elbowL.rotation.x = -0.35
      joints.elbowR.rotation.x = -0.35
      body.position.y += Math.abs(Math.cos(beat)) * 0.022 - 0.02
      waist.rotation.y = Math.sin(beat) * 0.08
    }
    const breath = Math.sin(seconds * 1.7 + tall * 9)
    waist.rotation.x += breath * 0.008
    joints.armL.rotation.z += breath * 0.006
    joints.armR.rotation.z -= breath * 0.006
    neck.rotation.x += moods[standing.mood].bow + Math.sin(seconds * 0.9 + wide) * 0.012 + speaking * Math.sin(seconds * 6.1) * 0.03
    neck.rotation.y += Math.sin(seconds * 0.55 + tall) * 0.03 + speaking * Math.sin(seconds * 2.7) * 0.05
    neck.rotation.z += Math.sin(seconds * 0.7) * 0.012
    root.updateWorldMatrix(true, true)
    if (gaze && pose !== "look away" && pose !== "head in hands") {
      const local = waist.worldToLocal(scratch.copy(gaze)).sub(neck.position)
      const turn = Math.max(-0.95, Math.min(0.95, Math.atan2(local.x, local.z)))
      neck.rotation.y += turn * 0.82
      const nod = Math.max(-0.35, Math.min(0.35, -Math.atan2(local.y - 0.17, Math.hypot(local.x, local.z))))
      neck.rotation.x += nod * 0.6
      for (const eye of parts.eyes) eye.rotation.set(nod * 0.3, turn * 0.24, 0)
    } else for (const eye of parts.eyes) eye.rotation.set(0, pose === "look away" ? 0.25 : 0, 0)
    const mood = moods[standing.mood]
    const syllable = speaking ? 0.35 + 0.65 * Math.abs(Math.sin(seconds * 9.3) * Math.sin(seconds * 5.1 + 1)) : 0
    const open = Math.max(mood.open, syllable * speaking)
    parts.gap.scale.y = 0.0001 + open * 0.0088
    parts.mouth.position.y = -0.056 - open * 0.0035
  }
  act("stand", 0, 0, null)
  return { root, look, act, headAt }
}

function held(what: NonNullable<Standing["holds"]>) {
  const group = new T.Group()
  group.position.set(0, -0.07, 0.01)
  if (what === "mug") group.add(tube(0.036, 0.032, 0.085, matte("#d9d2c4", { rough: 0.4 }), 0.0, 0, 0.05))
  if (what === "notebook") {
    const book = box(0.13, 0.17, 0.014, matte("#6b2a25", { rough: 0.7 }), 0, -0.02, 0.05)
    book.rotation.x = 1
    group.add(book)
  }
  if (what === "lantern") {
    const metal = matte("#3b3a37", { rough: 0.45, metal: 0.7 })
    const swing = new T.Group()
    swing.rotation.x = 1.92
    swing.add(tube(0.05, 0.056, 0.03, metal, 0, -0.27, 0), tube(0.016, 0.05, 0.045, metal, 0, -0.12, 0), tube(0.038, 0.042, 0.1, matte("#ffbf69", { glow: 2.6 }), 0, -0.2, 0))
    for (let i = 0; i < 4; i++) swing.add(tube(0.003, 0.003, 0.13, metal, Math.cos((i * Math.PI) / 2) * 0.05, -0.2, Math.sin((i * Math.PI) / 2) * 0.05))
    const ring = mesh(new T.TorusGeometry(0.045, 0.003, 6, 24), metal, 0, -0.055, 0)
    swing.add(ring)
    const light = new T.PointLight("#ffb05c", 5.5, 9, 1.7)
    light.position.set(0, -0.2, 0.08)
    swing.add(light)
    group.add(swing)
  }
  return group
}
