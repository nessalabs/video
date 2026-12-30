import * as T from "three"

const made = new Map<string, T.MeshStandardMaterial>()

export function matte(colour: string, { rough = 0.82, metal = 0, glow, map, side }: { rough?: number; metal?: number; glow?: number; map?: T.Texture; side?: T.Side } = {}) {
  const key = [colour, rough, metal, glow, map?.uuid, side].join()
  const found = made.get(key)
  if (found) return found
  const material = new T.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, map: map ?? null, side: side ?? T.FrontSide })
  if (glow) {
    material.emissive = new T.Color(colour)
    material.emissiveIntensity = glow
  }
  made.set(key, material)
  return material
}

export function mesh(geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const one = new T.Mesh(geometry, material)
  one.position.set(x, y, z)
  one.castShadow = true
  one.receiveShadow = true
  return one
}

export const box = (w: number, h: number, d: number, material: T.Material, x = 0, y = 0, z = 0) => mesh(new T.BoxGeometry(w, h, d), material, x, y, z)
export const tube = (top: number, bottom: number, h: number, material: T.Material, x = 0, y = 0, z = 0, around = 24) => mesh(new T.CylinderGeometry(top, bottom, h, around), material, x, y, z)
export const ball = (r: number, material: T.Material, x = 0, y = 0, z = 0) => mesh(new T.SphereGeometry(r, 24, 18), material, x, y, z)

export function turned(points: readonly (readonly [number, number])[], material: T.Material, around = 32) {
  const curve = new T.SplineCurve(points.map(([r, y]) => new T.Vector2(Math.max(0, r), y)))
  return mesh(new T.LatheGeometry(curve.getPoints(points.length * 5), around), material)
}

export function limb(from: number, middle: number, to: number, length: number, material: T.Material) {
  const cap = (r: number, y: number, up: number) => [0, 0.06, 0.16, 0.32, 0.52, 0.75].map((part): [number, number] => [r * Math.sin(Math.acos(1 - part)), y + up * r * (1 - part)])
  const points: [number, number][] = [...cap(from, 0, 1), [from, 0], [middle, -length * 0.4], [to, -length], ...cap(to, -length, -1).reverse()]
  const shape = new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(Math.max(0.0001, x), y)).reverse(), 20)
  shape.computeVertexNormals()
  return mesh(shape, material)
}

export function noise(x: number, y: number, z = 0) {
  const at = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return at - Math.floor(at)
}

export function paint(width: number, height: number, draw: (pen: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext("2d")!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  if (repeat) {
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.repeat.set(...repeat)
  }
  return texture
}

const boards = new Map<string, T.Texture>()
export function planks(colour: string, count: number, repeat: [number, number] = [1, 1]) {
  const key = [colour, count, ...repeat].join()
  const found = boards.get(key)
  if (found) return found
  const base = new T.Color(colour)
  const texture = paint(512, 512, (pen) => {
    const w = 512 / count
    for (let i = 0; i < count; i++) {
      const tone = base.clone().multiplyScalar(0.8 + noise(i, 3) * 0.35)
      pen.fillStyle = `#${tone.getHexString()}`
      pen.fillRect(i * w, 0, w, 512)
      pen.globalAlpha = 0.12
      for (let k = 0; k < 18; k++) {
        pen.fillStyle = noise(i, k) > 0.5 ? "#000000" : "#ffffff"
        pen.fillRect(i * w + noise(k, i) * w, 0, 1 + noise(i, k, 2) * 1.5, 512)
      }
      pen.globalAlpha = 0.75
      pen.fillStyle = "#0b0a09"
      pen.fillRect(i * w, 0, 2.5, 512)
      pen.fillRect(i * w, noise(i, 9) * 512, w, 2.5)
      pen.globalAlpha = 1
    }
  }, repeat)
  boards.set(key, texture)
  return texture
}
