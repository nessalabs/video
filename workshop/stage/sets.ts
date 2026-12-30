import * as T from "three"
import { ball, box, limb, matte, mesh, noise, paint, planks, tube, turned } from "./shapes.ts"
import type { Hour, Parts, SetName } from "./types.ts"

export type Place = { group: T.Group; back: string; fog: [string, number, number] | null; tick: (seconds: number) => void; light: number }

const skies: Record<Hour, { top: string; low: string; sun: string; sunPower: number; fill: string; fillPower: number; sea: string }> = {
  night: { top: "#0a1220", low: "#1c2c42", sun: "#9dbcf0", sunPower: 1.15, fill: "#3f5a80", fillPower: 0.85, sea: "#12202e" },
  dawn: { top: "#46618a", low: "#efb088", sun: "#ffc490", sunPower: 2.5, fill: "#8ba0c0", fillPower: 1.15, sea: "#3d566c" },
  day: { top: "#7fa6c9", low: "#dbe6ea", sun: "#fff3e0", sunPower: 3, fill: "#bfd2e2", fillPower: 1.5, sea: "#3f6a7d" },
  dusk: { top: "#2b3154", low: "#d4746a", sun: "#ff9a6a", sunPower: 2, fill: "#6a6a9a", fillPower: 1, sea: "#2c3a52" },
}

function sky(hour: Hour) {
  const { top, low } = skies[hour]
  const texture = paint(64, 512, (pen) => {
    const wash = pen.createLinearGradient(0, 0, 0, 512)
    wash.addColorStop(0, top)
    wash.addColorStop(0.36, top)
    wash.addColorStop(0.5, low)
    wash.addColorStop(1, low)
    pen.fillStyle = wash
    pen.fillRect(0, 0, 64, 512)
  })
  const dome = new T.Mesh(new T.SphereGeometry(70, 32, 24), new T.MeshBasicMaterial({ map: texture, side: T.BackSide, fog: false }))
  const group = new T.Group()
  group.add(dome)
  if (hour === "night") {
    const stars = new Float32Array(220 * 3)
    for (let i = 0; i < 220; i++) {
      const a = noise(i, 1) * Math.PI * 2
      const up = 0.12 + noise(i, 2) * 0.8
      stars.set([Math.cos(a) * 66 * Math.sqrt(1 - up * up), up * 66, Math.sin(a) * 66 * Math.sqrt(1 - up * up)], i * 3)
    }
    const dots = new T.BufferGeometry()
    dots.setAttribute("position", new T.BufferAttribute(stars, 3))
    group.add(new T.Points(dots, new T.PointsMaterial({ color: "#c9d8f0", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, fog: false })))
  }
  return group
}

function sea(hour: Hour, level: number) {
  const geometry = new T.PlaneGeometry(90, 90, 90, 90)
  geometry.rotateX(-Math.PI / 2)
  const water = new T.Mesh(geometry, new T.MeshStandardMaterial({ color: skies[hour].sea, roughness: 0.28, metalness: 0.25 }))
  water.position.y = level
  water.receiveShadow = true
  const at = geometry.attributes.position!
  const flat = Float32Array.from(at.array)
  const tick = (seconds: number) => {
    for (let i = 0; i < at.count; i++) {
      const x = flat[i * 3]!
      const z = flat[i * 3 + 2]!
      at.setY(i, Math.sin(x * 0.9 + seconds * 1.1) * 0.07 + Math.sin(z * 1.3 - seconds * 0.9 + x * 0.35) * 0.06 + Math.sin((x + z) * 2.7 + seconds * 1.8) * 0.018)
    }
    at.needsUpdate = true
    geometry.computeVertexNormals()
  }
  return { water, tick }
}

function lights(group: T.Group, hour: Hour, from: [number, number, number], power = 1) {
  const { sun, sunPower, fill, fillPower, low } = skies[hour]
  const key = new T.DirectionalLight(sun, sunPower * power)
  key.position.set(...from)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.left = key.shadow.camera.bottom = -5
  key.shadow.camera.right = key.shadow.camera.top = 5
  key.shadow.camera.far = 30
  key.shadow.normalBias = 0.02
  key.shadow.radius = 5
  group.add(key, key.target, new T.HemisphereLight(fill, low, fillPower * 0.7))
}

function lamp(group: T.Group, colour: string, power: number, at: [number, number, number], reach = 9, casts = true) {
  const light = new T.SpotLight(colour, power, reach, 1.15, 0.85, 1.35)
  light.position.set(...at)
  light.target.position.set(at[0], 0, at[2])
  light.castShadow = casts
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.normalBias = 0.02
  light.shadow.radius = 6
  const spill = new T.PointLight(colour, power * 0.16, reach, 1.5)
  spill.position.set(at[0], at[1] - 0.5, at[2])
  group.add(light, light.target, spill)
}

function window(hour: Hour, width: number, height: number, frame: string) {
  const group = new T.Group()
  const { top, low } = skies[hour]
  const view = paint(256, 256, (pen) => {
    const wash = pen.createLinearGradient(0, 0, 0, 256)
    wash.addColorStop(0, top)
    wash.addColorStop(0.62, low)
    wash.addColorStop(0.63, skies[hour].sea)
    wash.addColorStop(1, skies[hour].sea)
    pen.fillStyle = wash
    pen.fillRect(0, 0, 256, 256)
    pen.fillStyle = hour === "night" ? "#070c14" : "#27323f"
    pen.beginPath()
    pen.moveTo(0, 160)
    for (let x = 0; x <= 256; x += 8) pen.lineTo(x, 150 - noise(x, 4) * 12 - Math.sin(x / 40) * 8)
    pen.lineTo(256, 165)
    pen.lineTo(0, 165)
    pen.fill()
  })
  const glass = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map: view }))
  const wood = matte(frame, { rough: 0.7 })
  group.add(glass, box(width + 0.16, 0.08, 0.1, wood, 0, height / 2 + 0.03, 0.02), box(width + 0.24, 0.06, 0.2, wood, 0, -height / 2 - 0.02, 0.06), box(0.07, height, 0.1, wood, width / 2 + 0.03, 0, 0.02), box(0.07, height, 0.1, wood, -width / 2 - 0.03, 0, 0.02), box(0.035, height, 0.05, wood, 0, 0, 0.02), box(width, 0.035, 0.05, wood, 0, height * 0.12, 0.02))
  return group
}

function wall(width: number, height: number, colour: string, boards = 0) {
  const material = boards ? matte("#ffffff", { rough: 0.9, map: planks(colour, boards) }) : matte(colour, { rough: 0.95 })
  const one = new T.Mesh(new T.PlaneGeometry(width, height), material)
  one.receiveShadow = true
  return one
}

function chair(colour: string) {
  const group = new T.Group()
  const wood = matte(colour, { rough: 0.7 })
  group.add(box(0.42, 0.035, 0.4, wood, 0, 0.45, 0))
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) group.add(tube(0.017, 0.014, 0.45, wood, x * 0.18, 0.225, z * 0.17))
  for (const x of [-0.18, 0.18]) {
    const post = tube(0.014, 0.017, 0.48, wood, x, 0.69, -0.2)
    post.rotation.x = -0.12
    group.add(post)
  }
  for (const y of [0.62, 0.74, 0.88]) group.add(box(0.36, 0.05, 0.016, wood, 0, y, -0.19 - (y - 0.45) * 0.12))
  return group
}

function kettle(colour: string) {
  const group = new T.Group()
  const enamel = matte(colour, { rough: 0.25, metal: 0.15 })
  const spout = limb(0.024, 0.018, 0.012, 0.13, enamel)
  spout.position.set(0.075, 0.07, 0)
  spout.rotation.z = 2.35
  const handle = mesh(new T.TorusGeometry(0.075, 0.008, 8, 24, Math.PI), matte("#1d1a18", { rough: 0.5 }), 0, 0.155, 0)
  group.add(turned([[0.001, 0], [0.105, 0.005], [0.115, 0.06], [0.085, 0.135], [0.03, 0.17], [0.001, 0.172]], enamel), spout, handle, ball(0.013, matte("#1d1a18"), 0, 0.182, 0))
  return group
}

function kitchen(hour: Hour, parts: Parts): Place {
  const group = new T.Group()
  const boards = wall(7, 6, "#7d6a55", 14)
  boards.rotation.x = -Math.PI / 2
  boards.position.z = 0.4
  const paintwork = parts["kitchen.walls"] ?? "#5f7370"
  const back = wall(7, 3, paintwork, 22)
  back.position.set(0, 1.5, -2)
  const left = wall(6, 3, paintwork, 20)
  left.rotation.y = Math.PI / 2
  left.position.set(-2.9, 1.5, 0.6)
  const right = wall(6, 3, paintwork, 20)
  right.rotation.y = -Math.PI / 2
  right.position.set(2.9, 1.5, 0.6)
  const view = window(hour, 1.3, 1, "#d8d0bf")
  view.position.set(0.75, 1.65, -1.98)
  const wood = matte("#ffffff", { rough: 0.6, map: planks("#9a7550", 5) })
  const cupboard = matte("#3d4a49", { rough: 0.7 })
  group.add(boards, back, left, right, view, box(4, 0.05, 0.62, wood, 0.6, 0.92, -1.7), box(3.96, 0.86, 0.56, cupboard, 0.6, 0.45, -1.71))
  for (let i = 0; i < 6; i++) group.add(box(0.6, 0.7, 0.02, matte("#475655", { rough: 0.7 }), -1.05 + i * 0.66, 0.48, -1.42), ball(0.014, matte("#c9a862", { metal: 0.8, rough: 0.3 }), -0.82 + i * 0.66, 0.72, -1.4))
  const pot = kettle(parts["kettle.colour"] ?? "#a83a2c")
  pot.position.set(-0.55, 0.945, -1.66)
  pot.rotation.y = 0.5
  group.add(pot)
  for (const [x, y] of [[-1.7, 1.75], [-1.7, 2.15]] as const) {
    group.add(box(1.1, 0.03, 0.22, wood, x, y, -1.88))
    for (let i = 0; i < 6; i++) {
      const h = 0.11 + noise(i, y) * 0.08
      group.add(tube(0.042, 0.042, h, matte(["#c8bfa9", "#8a5c3a", "#4d6361", "#b6a489", "#6c3f33"][Math.floor(noise(i, y, 2) * 5)]!, { rough: 0.35 }), x - 0.42 + i * 0.165, y + 0.015 + h / 2, -1.87))
    }
  }
  const table = new T.Group()
  table.add(mesh(new T.CylinderGeometry(0.62, 0.62, 0.035, 48), wood, 0, 0.74, 0), tube(0.05, 0.075, 0.72, wood, 0, 0.36, 0), tube(0.28, 0.32, 0.03, wood, 0, 0.02, 0))
  table.add(tube(0.036, 0.032, 0.09, matte("#d9d2c4", { rough: 0.4 }), 0.22, 0.8, 0.14), tube(0.036, 0.032, 0.09, matte("#7b8f94", { rough: 0.4 }), -0.25, 0.8, 0.02))
  const chart = box(0.42, 0.003, 0.3, matte("#ddd3b8", { rough: 1 }), 0.02, 0.76, -0.16)
  chart.rotation.y = 0.3
  table.add(chart)
  table.position.set(0, 0, 0)
  group.add(table)
  const near = chair("#7a5637")
  near.position.set(-0.86, 0, -0.1)
  near.rotation.y = Math.PI / 2 - 0.1
  const far = chair("#7a5637")
  far.position.set(0.88, 0, -0.3)
  far.rotation.y = -Math.PI / 2 + 0.4
  group.add(near, far)
  const shade = turned([[0.03, 0.17], [0.06, 0.165], [0.13, 0.08], [0.21, 0]], matte(parts["lamp.shade"] ?? "#20342f", { rough: 0.45, side: T.DoubleSide }))
  shade.position.set(0, 1.92, 0)
  group.add(shade, tube(0.004, 0.004, 1.1, matte("#151515"), 0, 2.6, 0), ball(0.04, matte("#ffe2b0", { glow: 3 }), 0, 1.955, 0))
  lamp(group, parts["lamp.light"] ?? "#ffc27a", hour === "day" ? 7 : 26, [0, 1.93, 0.02])
  const { sun, sunPower, fill, fillPower, low } = skies[hour]
  const beam = new T.DirectionalLight(sun, sunPower * 0.85)
  beam.position.set(2.4, 2.8, 2.6)
  group.add(beam, new T.HemisphereLight(fill, low, fillPower * 0.42))
  const pane = new T.PointLight(sun, hour === "night" ? 2.2 : 5, 5, 1.4)
  pane.position.set(0.75, 1.7, -1.5)
  group.add(pane)
  return { group, back: "#0d1110", fog: null, tick: () => {}, light: 1 }
}

function lighthouse(lit: string) {
  const group = new T.Group()
  const stone = matte("#c9c4b8", { rough: 0.9 })
  group.add(turned([[0.001, 0], [1.05, 0], [0.86, 2.5], [0.68, 6], [0.62, 7]], stone), tube(0.82, 0.74, 0.16, matte("#2a2d31"), 0, 7.1, 0), tube(0.46, 0.46, 0.85, matte(lit, { glow: 3.4 }), 0, 7.6, 0), turned([[0.6, 8.05], [0.4, 8.4], [0.001, 8.7]], matte("#7a2a22", { rough: 0.5 })))
  group.add(turned([[0.94, 2], [0.86, 2.5], [0.8, 3.2]].map(([r, y]): [number, number] => [r! + 0.02, y!]), matte("#7a2a22", { rough: 0.6 })))
  const rock = mesh(new T.DodecahedronGeometry(3.2, 1), matte("#23262a", { rough: 1 }), 0, -1.5, 0)
  rock.scale.y = 0.6
  group.add(rock)
  const ray = new T.Mesh(new T.ConeGeometry(2.4, 26, 32, 1, true).translate(0, -13, 0).rotateZ(Math.PI / 2), new T.MeshBasicMaterial({ color: lit, transparent: true, opacity: 0.075, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false }))
  ray.position.y = 7.6
  group.add(ray)
  return { group, ray }
}

function boatHull(colour: string) {
  const group = new T.Group()
  const shape = new T.Shape()
  shape.moveTo(-0.72, -1.7)
  shape.lineTo(0.72, -1.7)
  shape.bezierCurveTo(0.95, 0, 0.8, 1.4, 0, 2.3)
  shape.bezierCurveTo(-0.8, 1.4, -0.95, 0, -0.72, -1.7)
  const hull = new T.ExtrudeGeometry(shape, { depth: 0.62, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 24 })
  hull.rotateX(Math.PI / 2)
  const cabin = matte("#cfcabd", { rough: 0.7 })
  group.add(mesh(hull, matte(colour, { rough: 0.55 }), 0, 0.36, 0), box(0.86, 0.8, 0.95, cabin, 0, 0.8, -0.65), box(0.96, 0.06, 1.1, matte("#39424a"), 0, 1.23, -0.62), box(0.7, 0.28, 0.02, matte("#ffdca0", { glow: 0.8 }), 0, 0.95, -0.165), tube(0.018, 0.025, 1.3, matte("#8a8a84", { metal: 0.5 }), 0, 1.85, -0.8))
  return group
}

function pier(hour: Hour, parts: Parts): Place {
  const group = new T.Group()
  const { water, tick } = sea(hour, -0.75)
  group.add(sky(hour), water)
  const deck = new T.Mesh(new T.BoxGeometry(3.1, 0.09, 18), matte("#ffffff", { rough: 0.85, map: (() => { const map = planks("#8a7d6d", 30).clone(); map.rotation = Math.PI / 2; map.wrapS = map.wrapT = T.RepeatWrapping; map.needsUpdate = true; return map })() }))
  deck.position.set(0, -0.045, -5)
  deck.receiveShadow = true
  group.add(deck)
  const post = matte("#4a4038", { rough: 0.95 })
  const iron = matte("#33373b", { rough: 0.5, metal: 0.6 })
  for (let i = 0; i < 7; i++)
    for (const side of [-1, 1]) {
      const z = 2 - i * 2.2
      group.add(tube(0.09, 0.1, 1.9, post, side * 1.5, 0, z), tube(0.095, 0.095, 0.04, iron, side * 1.5, 0.95, z))
      if (i < 6) {
        const rope = new T.CatmullRomCurve3([new T.Vector3(side * 1.5, 0.82, z), new T.Vector3(side * 1.5, 0.58, z - 1.1), new T.Vector3(side * 1.5, 0.82, z - 2.2)])
        group.add(mesh(new T.TubeGeometry(rope, 14, 0.016, 7), matte("#a89472", { rough: 1 })))
      }
    }
  for (const [x, z] of [[-1.5, -2.4], [1.5, -6.8]] as const) {
    group.add(tube(0.03, 0.04, 2.7, iron, x, 1.35, z), box(0.34, 0.03, 0.03, iron, x - Math.sign(x) * 0.15, 2.66, z), tube(0.03, 0.085, 0.1, iron, x - Math.sign(x) * 0.3, 2.58, z), ball(0.05, matte(parts["lamp.light"] ?? "#ffc27a", { glow: 3 }), x - Math.sign(x) * 0.3, 2.52, z))
    if (hour !== "day") lamp(group, parts["lamp.light"] ?? "#ffc27a", 22, [x - Math.sign(x) * 0.3, 2.5, z], 8, z > -4)
  }
  for (const [x, y, z, turn] of [[1.12, 0.19, 0.9, 0.2], [1.1, 0.56, 0.92, -0.15], [-1.1, 0.19, -4.2, 0.5]] as const) {
    const crate = box(0.5, 0.36, 0.4, matte("#ffffff", { rough: 0.9, map: planks("#7a634a", 4) }), x, y, z)
    crate.rotation.y = turn
    group.add(crate)
  }
  const ship = boatHull(parts["boat.hull"] ?? "#2d5560")
  ship.position.set(3.2, -0.55, -3.6)
  ship.rotation.y = 0.12
  const tower = lighthouse(parts["lighthouse.light"] ?? "#d9f0c2")
  tower.group.position.set(-9, -0.6, -26)
  group.add(ship, tower.group)
  const town = new T.Group()
  for (let i = 0; i < 26; i++) {
    const w = 1 + noise(i, 1) * 1.6
    const h = 0.8 + noise(i, 2) * 2
    const x = 5 + i * 1.5 - noise(i, 3)
    town.add(box(w, h, 1.4, matte("#1b222c", { rough: 1 }), x, h / 2 - 0.5, -32 + i * 0.55))
    if (noise(i, 6) > 0.45) town.add(box(0.14, 0.18, 0.02, matte("#ffc880", { glow: 2 }), x + (noise(i, 7) - 0.5) * w * 0.6, h * 0.45, -31.28 + i * 0.55))
  }
  group.add(town)
  lights(group, hour, [4, 5, 4.5])
  const { sun } = skies[hour]
  const rim = new T.DirectionalLight(sun, 1.4)
  rim.position.set(-5, 4, -7)
  group.add(rim)
  return {
    group, back: skies[hour].low, fog: [skies[hour].low, 9, 62], light: 1,
    tick: (seconds) => {
      tick(seconds)
      ship.position.y = -0.55 + Math.sin(seconds * 0.9) * 0.05
      ship.rotation.z = Math.sin(seconds * 0.7) * 0.03
      tower.ray.rotation.y = seconds * 0.7
    },
  }
}

function dial(size: number, needle: number) {
  const group = new T.Group()
  const facePaint = paint(128, 128, (pen) => {
    pen.fillStyle = "#f2dfae"
    pen.fillRect(0, 0, 128, 128)
    pen.strokeStyle = "#3a2a18"
    pen.lineWidth = 3
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (1.15 + i * 0.07)
      pen.beginPath()
      pen.moveTo(64 + Math.cos(a) * 46, 84 + Math.sin(a) * 46)
      pen.lineTo(64 + Math.cos(a) * 56, 84 + Math.sin(a) * 56)
      pen.stroke()
    }
  })
  const plate = new T.Mesh(new T.CircleGeometry(size, 32), new T.MeshStandardMaterial({ map: facePaint, emissiveMap: facePaint, emissive: "#ffb560", emissiveIntensity: 0.9, roughness: 0.4 }))
  const hand = box(0.003, size * 0.75, 0.003, matte("#7a1a12"), 0, size * 0.2, 0.004)
  hand.rotation.z = needle
  group.add(plate, hand, mesh(new T.TorusGeometry(size, size * 0.1, 8, 32), matte("#2a2a2a", { rough: 0.4, metal: 0.7 })))
  return { group, hand }
}

function radioRoom(hour: Hour, parts: Parts): Place {
  const group = new T.Group()
  const floor = wall(6, 5, "#4d4238", 12)
  floor.rotation.x = -Math.PI / 2
  floor.position.z = 0.5
  const colour = parts["radio.walls"] ?? "#4a3f38"
  const back = wall(6, 2.8, colour, 18)
  back.position.set(0, 1.4, -1.4)
  const left = wall(5, 2.8, colour, 15)
  left.rotation.y = Math.PI / 2
  left.position.set(-2.1, 1.4, 0.9)
  const right = wall(5, 2.8, colour, 15)
  right.rotation.y = -Math.PI / 2
  right.position.set(2.3, 1.4, 0.9)
  const view = window(hour, 0.95, 0.9, "#6b5a48")
  view.position.set(1.4, 1.62, -1.38)
  const map = paint(512, 384, (pen) => {
    pen.fillStyle = "#cfc39f"
    pen.fillRect(0, 0, 512, 384)
    pen.fillStyle = "#8fa9a5"
    pen.beginPath()
    pen.moveTo(0, 120)
    for (let x = 0; x <= 512; x += 16) pen.lineTo(x, 140 + Math.sin(x / 60) * 46 + noise(x, 1) * 26)
    pen.lineTo(512, 384)
    pen.lineTo(0, 384)
    pen.fill()
    pen.strokeStyle = "#5a5240"
    pen.lineWidth = 1
    pen.globalAlpha = 0.4
    for (let i = 0; i < 12; i++) {
      pen.strokeRect(i * 46, -2, 46, 388)
      pen.strokeRect(-2, i * 40, 516, 40)
    }
    pen.globalAlpha = 1
    pen.strokeStyle = "#a02c20"
    pen.lineWidth = 4
    pen.beginPath()
    pen.moveTo(90, 330)
    pen.lineTo(220, 250)
    pen.lineTo(350, 270)
    pen.stroke()
    pen.beginPath()
    pen.arc(362, 268, 14, 0, 7)
    pen.stroke()
  })
  const chart = new T.Mesh(new T.PlaneGeometry(1.25, 0.92), new T.MeshStandardMaterial({ map, roughness: 1 }))
  chart.position.set(-1.25, 1.7, -1.385)
  chart.receiveShadow = true
  const wood = matte("#ffffff", { rough: 0.6, map: planks("#7b5a3c", 4) })
  group.add(floor, back, left, right, view, chart, box(3, 0.05, 0.75, wood, 0, 0.75, -0.95), box(0.06, 0.74, 0.7, wood, -1.4, 0.37, -0.95), box(0.06, 0.74, 0.7, wood, 1.4, 0.37, -0.95))
  const metal = matte(parts["radio.case"] ?? "#4c5a54", { rough: 0.45, metal: 0.35 })
  const hands: T.Object3D[] = []
  group.add(box(1.05, 0.46, 0.36, metal, -0.1, 1.005, -1.12), box(0.5, 0.32, 0.3, matte("#3a3f42", { rough: 0.5, metal: 0.4 }), 0.75, 0.935, -1.12))
  for (const [x, y, r, n] of [[-0.42, 1.09, 0.085, 0.4], [-0.18, 1.09, 0.085, -0.5]] as const) {
    const one = dial(r, n)
    one.group.position.set(x, y, -0.935)
    hands.push(one.hand)
    group.add(one.group)
  }
  for (let i = 0; i < 6; i++) {
    const knob = tube(0.019, 0.022, 0.03, matte("#1b1b1b", { rough: 0.4 }), -0.5 + i * 0.1, 0.87, -0.93)
    knob.rotation.x = Math.PI / 2
    group.add(knob)
  }
  for (let i = 0; i < 9; i++) group.add(box(0.27, 0.006, 0.004, matte("#1c211f"), 0.22, 0.99 + i * 0.02, -0.938))
  for (let i = 0; i < 4; i++) group.add(ball(0.009, matte(i === 1 ? "#ff5a3c" : "#8be08a", { glow: 2.2 }), 0.6 + i * 0.07, 1.02, -0.965))
  group.add(tube(0.075, 0.085, 0.015, matte("#20382f", { rough: 0.4 }), -1.05, 0.785, -0.95), tube(0.008, 0.008, 0.34, matte("#b08a4a", { metal: 0.8, rough: 0.3 }), -1.05, 0.95, -0.95))
  const shade = turned([[0.045, 0.085], [0.07, 0.075], [0.135, 0]], matte(parts["lamp.shade"] ?? "#20342f", { rough: 0.45, side: T.DoubleSide }))
  shade.position.set(-1.05, 1.1, -0.95)
  group.add(shade)
  const papers = box(0.22, 0.012, 0.3, matte("#e5dfcf", { rough: 1 }), -0.55, 0.782, -0.72)
  papers.rotation.y = 0.25
  group.add(papers)
  const seat = chair("#5a4330")
  seat.position.set(-0.05, 0, -0.18)
  seat.rotation.y = Math.PI
  group.add(seat)
  lamp(group, parts["lamp.light"] ?? "#ffc27a", 13, [-1.05, 1.12, -0.93], 5, false)
  const bulb = new T.SpotLight(parts["lamp.light"] ?? "#ffc27a", hour === "day" ? 6 : 16, 8, 0.95, 0.9, 1.35)
  bulb.position.set(-1.35, 2.5, 1.6)
  bulb.target.position.set(0.2, 1, -0.4)
  bulb.castShadow = true
  bulb.shadow.mapSize.set(1024, 1024)
  bulb.shadow.normalBias = 0.02
  const { sun, fill, fillPower, low } = skies[hour]
  const pane = new T.PointLight(sun, 6, 5, 1.4)
  pane.position.set(1.4, 1.75, -0.95)
  const glow = new T.PointLight("#ffb560", 1.1, 2.4, 1.5)
  glow.position.set(-0.2, 1.1, -0.65)
  group.add(bulb, bulb.target, pane, glow, new T.HemisphereLight(fill, low, fillPower * 0.5))
  return { group, back: "#0b0a09", fog: null, light: 1, tick: (seconds) => hands.forEach((hand, i) => (hand.rotation.z = Math.sin(seconds * (2.3 + i) + i) * 0.24 + Math.sin(seconds * 7.7) * 0.05 + (i ? -0.35 : 0.3))) }
}

function boat(hour: Hour, parts: Parts): Place {
  const group = new T.Group()
  const { water, tick } = sea(hour, -0.8)
  group.add(sky(hour), water)
  const deckGroup = new T.Group()
  const hullPaint = matte(parts["boat.hull"] ?? "#2d5560", { rough: 0.5 })
  const shape = new T.Shape()
  shape.moveTo(-1.5, -4)
  shape.lineTo(1.5, -4)
  shape.bezierCurveTo(1.75, 0, 1.5, 2.4, 0, 4.4)
  shape.bezierCurveTo(-1.5, 2.4, -1.75, 0, -1.5, -4)
  const hull = new T.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false, curveSegments: 30 })
  hull.rotateX(Math.PI / 2)
  hull.rotateY(Math.PI)
  const boards = new T.ShapeGeometry(shape, 30)
  boards.rotateX(-Math.PI / 2)
  const uv = boards.attributes.uv!
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3)
  const top = new T.Mesh(boards, matte("#ffffff", { rough: 0.8, map: planks("#a58d6c", 16, [1, 1]) }))
  top.position.y = 0.006
  top.receiveShadow = true
  deckGroup.add(mesh(hull, hullPaint, 0, 0, 0), top)
  const white = matte("#d9d5ca", { rough: 0.7 })
  const rail = matte("#c7c9c6", { rough: 0.35, metal: 0.6 })
  for (const side of [-1, 1])
    for (const y of [0.45, 0.85]) {
      const points = [[1.48, 3.6], [1.6, 1.6], [1.55, 0], [1.3, -1.7], [0.72, -3.2], [0.05, -4.1]].map(([x, z]) => new T.Vector3(side * x!, y, z!))
      deckGroup.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 40, 0.016, 8), rail))
    }
  for (const side of [-1, 1]) for (const [x, z] of [[1.48, 3.6], [1.6, 1.6], [1.55, 0], [1.3, -1.7], [0.72, -3.2]] as const) deckGroup.add(tube(0.014, 0.014, 0.86, rail, side * x, 0.43, z))
  const house = new T.Group()
  house.add(box(1.7, 1.05, 1.5, white, 0, 0.52, 0), box(1.86, 0.07, 1.75, matte("#39424a", { rough: 0.6 }), 0, 1.98, 0), box(1.7, 0.18, 1.5, white, 0, 1.87, 0))
  for (const x of [-0.82, 0.82]) for (const z of [-0.72, 0.72]) house.add(box(0.07, 0.8, 0.07, white, x, 1.4, z))
  house.add(box(1.6, 0.72, 0.01, matte("#7f9aa6", { rough: 0.1, metal: 0.3 }), 0, 1.42, -0.73), box(0.01, 0.72, 1.4, matte("#7f9aa6", { rough: 0.1, metal: 0.3 }), -0.83, 1.42, 0))
  const wheel = mesh(new T.TorusGeometry(0.2, 0.018, 8, 28), matte("#6d4a2c", { rough: 0.5 }), 0.3, 1.25, 0.86)
  house.add(wheel)
  house.position.set(0, 0, -1.9)
  deckGroup.add(house)
  const coil = mesh(new T.TorusGeometry(0.2, 0.035, 8, 28), matte("#b59d74", { rough: 1 }), -1, 0.05, 0.9)
  coil.rotation.x = Math.PI / 2
  const second = coil.clone()
  second.position.y = 0.11
  second.scale.setScalar(0.92)
  deckGroup.add(coil, second, box(0.62, 0.34, 0.42, matte("#b4482f", { rough: 0.6 }), 1.02, 0.17, 0.4))
  group.add(deckGroup)
  const tower = lighthouse(parts["lighthouse.light"] ?? "#d9f0c2")
  tower.group.position.set(9, -0.7, -30)
  group.add(tower.group)
  if (hour === "dawn" || hour === "dusk") {
    const disc = new T.Mesh(new T.CircleGeometry(2.2, 40), new T.MeshBasicMaterial({ color: "#ffe3b8", fog: false }))
    disc.position.set(-14, 2.4, -58)
    group.add(disc)
  }
  lights(group, hour, [-4.5, 3.2, 3.4])
  const rim = new T.DirectionalLight(skies[hour].sun, 2.2)
  rim.position.set(-5, 2.4, -9)
  group.add(rim)
  return {
    group, back: skies[hour].low, fog: [skies[hour].low, 12, 66], light: 1,
    tick: (seconds) => {
      tick(seconds)
      water.position.y = -0.8 + Math.sin(seconds * 0.8) * 0.07
      tower.group.position.y = -0.7 + Math.sin(seconds * 0.8) * 0.1
      tower.ray.rotation.y = seconds * 0.7
    },
  }
}

function studio(): Place {
  const group = new T.Group()
  const paper = matte("#8b8e90", { rough: 1 })
  const floor = new T.Mesh(new T.PlaneGeometry(30, 30), paper)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  const key = new T.DirectionalLight("#fff1df", 2.7)
  key.position.set(-2.4, 3.6, 4)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.left = key.shadow.camera.bottom = -2.4
  key.shadow.camera.right = key.shadow.camera.top = 2.4
  key.shadow.normalBias = 0.02
  key.shadow.radius = 6
  const rim = new T.DirectionalLight("#cfe0ff", 1.9)
  rim.position.set(3, 3, -4)
  group.add(floor, key, rim, new T.HemisphereLight("#dfe6ee", "#77716a", 1.05))
  return { group, back: "#8b8e90", fog: ["#8b8e90", 6, 16], light: 1, tick: () => {} }
}

const builders: Record<SetName, (hour: Hour, parts: Parts) => Place> = { kitchen, pier, "radio room": radioRoom, boat, studio }

export const partsOf: Record<SetName, readonly string[]> = {
  kitchen: ["kitchen.walls", "kettle.colour", "lamp.shade", "lamp.light"],
  pier: ["lamp.light", "boat.hull", "lighthouse.light"],
  "radio room": ["radio.walls", "radio.case", "lamp.shade", "lamp.light"],
  boat: ["boat.hull", "lighthouse.light"],
  studio: [],
}

export const buildSet = (name: SetName, hour: Hour, parts: Parts) => builders[name](hour, parts)
export const buildKettle = kettle
export const buildBoat = boatHull
export const buildLighthouse = (light: string) => lighthouse(light).group
export const buildChair = chair
