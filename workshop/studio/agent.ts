import type { Hour, Mood, Move, Picture, Pose, Standing, Style, Top, Wear } from "../stage/types.ts"
import { characterOf, editShot, firstName, inScene, repicture, second, type Scene, type Shot, type Show } from "./show.ts"

export type Choice = { id: string; name: string; who?: string; wear?: Partial<Wear>; version?: number; text?: string }
export type Reply = { text: string; edit?: (show: Show) => Show; choices?: { kind: "outfit" | "sound" | "line"; who?: string; cue?: string; list: readonly Choice[] } }

const colours: Record<string, string> = { red: "#9c2f2a", yellow: "#d6a022", green: "#4f6d45", blue: "#33566b", navy: "#1f2d44", black: "#1c1d20", white: "#dcd8cd", grey: "#6c7276", gray: "#6c7276", brown: "#6a4a32", orange: "#c5642a", purple: "#5a4270", pink: "#b56a7c", cream: "#d6c8a6" }
const poses: [RegExp, Pose, string][] = [
  [/\b(head in (his|her|their)?\s*hands|breaks? down|crying|cries)\b/, "head in hands", "has their head in their hands"],
  [/\b(sit|sits|sitting|seated)\b/, "sit", "is sitting"],
  [/\b(cross(es|ed)? (his|her|their)? ?arms|arms (crossed|folded))\b/, "arms crossed", "has crossed arms"],
  [/\b(hands? in (his|her|their)? ?pockets?|pockets?)\b/, "hands in pockets", "has their hands in their pockets"],
  [/\b(lean|leans|leaning)\b/, "lean", "is leaning"],
  [/\b(point|points|pointing)\b/, "point", "is pointing"],
  [/\b(look|looks|looking|turns?) away\b/, "look away", "looks away"],
  [/\b(walk|walks|walking)\b/, "walk", "is walking"],
  [/\b(holds? up|raises?|lifts?)\b/, "hold up", "holds it up"],
  [/\b(on the radio|microphone|calls in)\b/, "radio", "is on the radio"],
  [/\b(stand|stands|standing)\b/, "stand", "is standing"],
]
const moods: [RegExp, Mood][] = [
  [/\b(smil\w*|happy|happier|warm(er)? (face|look)|kind(er)?)\b/, "warm"],
  [/\b(worr\w*|nervous|afraid|scared|anxious|fright\w*)\b/, "worried"],
  [/\b(angry|angrier|furious|mad|cross with|rage)\b/, "angry"],
  [/\b(sad|sadder|upset|grie\w*|hurt)\b/, "sad"],
  [/\b(surpris\w*|shock\w*|startled)\b/, "surprised"],
  [/\b(tired|exhausted|worn out)\b/, "tired"],
  [/\b(calm|calmer|neutral|blank)\b/, "calm"],
]
const hours: [RegExp, Hour][] = [[/\b(at |make it )?night\b/, "night"], [/\b(dawn|sunrise|early morning)\b/, "dawn"], [/\b(dusk|sunset|evening)\b/, "dusk"], [/\b(daytime|midday|noon|make it day|day light|daylight)\b/, "day"]]
const styles: [RegExp, Style][] = [[/\b(drawn|cartoon|ink|comic|illustrat\w*)\b/, "drawn"], [/\b(black and white|mono(chrome)?)\b/, "mono"], [/\b(soft|dreamy|hazy)\b/, "soft"], [/\b(film look|filmic|natural look)\b/, "film"]]
const movesOf: [RegExp, Move][] = [[/\b(push(es)? in|move in|creep in)\b/, "push in"], [/\b(pull(s)? (out|back))\b/, "pull out"], [/\b(drift|pan|slide)s? left\b/, "drift left"], [/\b(drift|pan|slide)s? right\b/, "drift right"], [/\b(rise|crane up|lift the camera)\b/, "rise"], [/\b(hold the camera still|no movement|lock(ed)? off|camera still)\b/, "still"]]

const find = <T,>(text: string, rows: readonly (readonly [RegExp, T, ...unknown[]])[]) => rows.find(([words]) => words.test(text))

function peopleIn(text: string, show: Show) {
  const lower = text.toLowerCase()
  return show.characters.filter((one) => new RegExp(`(^|[^\\p{L}])@?${firstName(one).toLowerCase()}([^\\p{L}]|$)`, "u").test(lower))
}

function outfit(text: string, wear: Wear): Partial<Wear> | null {
  const colour = Object.keys(colours).find((name) => new RegExp(`\\b${name}\\b`).test(text))
  const kinds: [RegExp, Top][] = [[/\brain ?coat\b/, "raincoat"], [/\bcoat\b/, "coat"], [/\b(jumper|sweater|pullover|knit)\b/, "jumper"], [/\bshirt\b/, "shirt"]]
  const top = find(text, kinds)?.[1]
  const next: { -readonly [K in keyof Wear]?: Wear[K] } = {}
  if (top) {
    next.top = top
    next.topColour = colour ? colours[colour]! : top === "raincoat" ? "#d6a022" : wear.topColour
  } else if (colour && /\b(trousers|jeans|legs)\b/.test(text)) next.legsColour = colours[colour]!
  else if (colour && /\bscarf\b/.test(text)) next.scarfColour = colours[colour]!
  const extras = new Set(wear.extras)
  const without = /\b(without|no|take off|takes off|remove|lose)\b/.test(text)
  if (/\b(break|broken|breaks|cracked|smashed)\b/.test(text) && /\bglasses\b/.test(text)) {
    extras.delete("glasses")
    extras.add("broken glasses")
  } else if (/\bglasses\b/.test(text)) {
    extras.delete("broken glasses")
    if (without) extras.delete("glasses")
    else extras.add("glasses")
  }
  for (const [words, extra] of [[/\bscarf\b/, "scarf"], [/\b(cap|hat)\b/, "cap"], [/\bhood\b/, "hood up"]] as const) if (words.test(text)) {
    if (without || (extra === "hood up" && /\bhood down\b/.test(text))) extras.delete(extra)
    else extras.add(extra)
  }
  if ([...extras].join() !== [...wear.extras].join()) next.extras = [...extras]
  return Object.keys(next).length ? next : null
}

const redress = (picture: Picture, who: string, edit: (one: Standing) => Standing): Picture => ({ ...picture, people: picture.people.map((one) => (one.who === who ? edit(one) : one)) })

export const dress = (show: Show, shots: readonly string[], who: string, wear: Partial<Wear>) => shots.reduce((now, id) => editShot(now, id, (shot) => (shot.picture.people.some((one) => one.who === who) ? repicture(shot, (picture) => redress(picture, who, (one) => ({ ...one, wear: { ...one.wear, ...wear } }))) : shot)), show)

const list = (parts: readonly string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`)

export function answer(said: string, show: Show, scene: Scene, shot: Shot): Reply {
  const text = said.toLowerCase()
  const named = peopleIn(said, show)
  const here = named.filter(({ id }) => shot.picture.people.some((one) => one.who === id))
  const missing = named.filter(({ id }) => !shot.picture.people.some((one) => one.who === id))
  const lead = shot.picture.camera.on ?? shot.picture.people[0]?.who
  const subjects = here.length ? here : missing.length ? [] : show.characters.filter(({ id }) => id === lead)

  const quoted = /[“"]([^”"]+)[”"]/.exec(said)?.[1] ?? /\bsays?:?\s+(.+)$/i.exec(said)?.[1]
  const speaker = named[0] ?? characterOf(show, shot.line?.who ?? lead ?? null)
  if (/\bsays?\b/.test(text) && quoted && speaker) {
    const line = quoted.trim().replace(/^./, (letter) => letter.toUpperCase()).replace(/([\p{L}\d])$/u, "$1.")
    return { text: `@${firstName(speaker).toLowerCase()} now says “${line}”`, edit: (now) => editShot(now, shot.id, (one) => repicture({ ...one, line: { who: speaker.id, text: line, at: one.line?.at ?? 10 } }, (picture) => picture)) }
  }
  const counted = /\b(some|a few|two|three|other|different|options|ideas|choices|what (could|should|might))\b/.test(text)
  if (counted && /\b(outfit|outfits|clothes|costume|costumes|wear|coat|coats)\b/.test(text) && subjects[0]) {
    const who = subjects[0]
    const known = who.outfits.map((one): Choice => ({ id: one.id, name: one.name, who: who.id, wear: one.wear }))
    const extra: Choice[] = [
      { id: "new-1", name: "Navy coat, scarf", who: who.id, wear: { top: "coat", topColour: "#1f2d44", extras: ["scarf"], scarfColour: "#a9682f" } },
      { id: "new-2", name: "Cream jumper", who: who.id, wear: { top: "jumper", topColour: "#cdbd98", extras: [] } },
      { id: "new-3", name: "Red raincoat, hood up", who: who.id, wear: { top: "raincoat", topColour: "#9c2f2a", extras: ["hood up"] } },
    ]
    return { text: `Three for @${firstName(who).toLowerCase()}. Pick one and I’ll use it in the whole scene.`, choices: { kind: "outfit", who: who.id, list: [...extra, ...known].slice(0, 3) } }
  }
  const sound = scene.effects.find(({ name }) => name.toLowerCase().split(" ").some((word) => word.length > 3 && text.includes(word)))
  if (/\b(sound|version|versions|hear)\b/.test(text) || (sound && counted)) {
    const target = sound ?? scene.effects[0]
    if (target) return { text: `Five of the ${target.name.toLowerCase()}. Hover to hear one, click to use it.`, choices: { kind: "sound", cue: target.id, list: [1, 2, 3, 4, 5].map((version) => ({ id: `${version}`, name: `Version ${version}`, version })) } }
  }

  const did: string[] = []
  const edits: ((picture: Picture) => Picture)[] = []
  let length = shot.length
  const wholeScene = /\b(whole scene|every shot|all shots|the scene)\b/.test(text)
  for (const one of subjects) {
    const name = `@${firstName(one).toLowerCase()}`
    const standing = shot.picture.people.find(({ who }) => who === one.id)!
    const wear: Wear = { ...show.look[one.id]!.wear, ...standing.wear }
    const clothes = outfit(text, wear)
    const pose = /\b(camera|zoom)\b/.test(text) && !here.length ? undefined : find(text, poses)
    const mood = find(text, moods)
    if (clothes) did.push(`${name} ${clothes.top ? `is in the ${Object.keys(colours).find((colour) => text.includes(colour)) ?? ""} ${clothes.top}`.replace("  ", " ") : clothes.extras?.includes("broken glasses") ? "has broken glasses" : "is dressed as you said"}`)
    if (pose) did.push(`${name} ${pose[2] as string}`)
    if (mood) did.push(`${name} looks ${mood[1]}`)
    const facing = /\blooks? at (the )?camera\b/.test(text) ? "camera" : here.length > 1 && /\blooks? at\b/.test(text) ? here.find(({ id }) => id !== one.id)?.id : undefined
    if (clothes || pose || mood || facing) edits.push((picture) => redress(picture, one.id, (now) => ({ ...now, ...(clothes ? { wear: { ...now.wear, ...clothes } } : {}), ...(pose ? { pose: pose[1] } : {}), ...(mood ? { mood: mood[1] } : {}), ...(facing ? { facing } : {}) })))
  }
  const enters = /\b(add|bring|put|enter|enters|comes in|walks in|join|joins)\b/.test(text) ? missing : []
  for (const one of enters) {
    did.push(`@${firstName(one).toLowerCase()} is in the shot`)
    edits.push((picture) => ({ ...picture, people: [...picture.people, { who: one.id, x: picture.people.length ? Math.min(1.4, Math.max(...picture.people.map(({ x }) => x)) + 0.75) : 0, z: 0.1, turn: -30, pose: find(text, poses)?.[1] ?? "stand", mood: find(text, moods)?.[1] ?? "calm", facing: picture.people[0]?.who ?? null }] }))
  }
  if (/\b(remove|without|take out|lose)\b/.test(text) && here.length && !outfit(text, show.look[here[0]!.id]!.wear)) for (const one of here) {
    did.push(`@${firstName(one).toLowerCase()} is out of the shot`)
    edits.push((picture) => ({ ...picture, people: picture.people.filter(({ who }) => who !== one.id), camera: { ...picture.camera, on: picture.camera.on === one.id ? null : picture.camera.on } }))
  }
  const aim = (edit: Partial<Picture["camera"]> | ((camera: Picture["camera"]) => Partial<Picture["camera"]>), what: string) => {
    did.push(what)
    edits.push((picture) => ({ ...picture, camera: { ...picture.camera, ...(typeof edit === "function" ? edit(picture.camera) : edit) } }))
  }
  if (/\b(close ?-?up|closer|tighter|zoom in)\b/.test(text)) aim((camera) => ({ on: subjects[0]?.id ?? camera.on, distance: Math.max(1.2, camera.distance * 0.62), zoom: Math.min(75, camera.zoom * 1.15) }), "the camera is closer")
  if (/\b(wide|wider|zoom out|further|farther|pull the camera back)\b/.test(text)) aim((camera) => ({ distance: Math.min(7, camera.distance * 1.55), zoom: Math.max(24, camera.zoom * 0.88) }), "the shot is wider")
  if (/\b(low angle|from below|lower)\b/.test(text)) aim({ tilt: -9 }, "the camera is low")
  if (/\b(high angle|from above|higher|overhead)\b/.test(text)) aim({ tilt: 28 }, "the camera looks down")
  if (/\bfrom (the )?(left)\b/.test(text)) aim((camera) => ({ angle: camera.angle - 35 }), "the camera is on the left")
  if (/\bfrom (the )?(right)\b/.test(text)) aim((camera) => ({ angle: camera.angle + 35 }), "the camera is on the right")
  if (/\bbehind\b/.test(text) && /\b(camera|from|shot)\b/.test(text)) aim((camera) => ({ angle: camera.angle + 150 }), "the camera is behind them")
  const move = find(text, movesOf)
  if (move) aim({ move: move[1] }, move[1] === "still" ? "the camera holds still" : `the camera does a slow ${move[1]}`)
  const hour = find(text, hours)
  if (hour) {
    did.push(`it is ${hour[1] === "day" ? "daytime" : hour[1]}`)
    edits.push((picture) => ({ ...picture, hour: hour[1] }))
  }
  const style = find(text, styles)
  if (style) {
    did.push(style[1] === "mono" ? "it is in black and white" : `it has the ${style[1]} look`)
    edits.push((picture) => ({ ...picture, grade: { ...picture.grade, style: style[1] } }))
  }
  if (/\b(warmer|golden)\b/.test(text)) {
    did.push("the light is warmer")
    edits.push((picture) => ({ ...picture, grade: { ...picture.grade, warmth: Math.min(100, picture.grade.warmth + 35) } }))
  }
  if (/\b(colder|cooler|bluer)\b/.test(text)) {
    did.push("the light is colder")
    edits.push((picture) => ({ ...picture, grade: { ...picture.grade, warmth: Math.max(-100, picture.grade.warmth - 35) } }))
  }
  if (/\b(contrast|harsher|punchier)\b/.test(text)) {
    did.push("there is more contrast")
    edits.push((picture) => ({ ...picture, grade: { ...picture.grade, contrast: Math.min(100, picture.grade.contrast + 30) } }))
  }
  if (/\b(longer|slower|hold it)\b/.test(text)) {
    length = Math.round(shot.length * 1.35)
    did.push(`it runs ${(length / second).toFixed(1)} s`)
  }
  if (/\b(shorter|faster|quicker|trim it)\b/.test(text)) {
    length = Math.max(12, Math.round(shot.length * 0.7))
    did.push(`it runs ${(length / second).toFixed(1)} s`)
  }
  if (!did.length) {
    if (missing.length) return { text: `@${firstName(missing[0]!).toLowerCase()} is not in this shot. Say “bring in @${firstName(missing[0]!).toLowerCase()}” to add them.` }
    return { text: "This sample understands clothes, poses, moods, lines, the camera, light and length. Try “put @june in a red coat, looking away”." }
  }
  const ids = wholeScene ? scene.shots.map(({ id }) => id) : [shot.id]
  const words = list(did.map((one, i) => {
    const who = /^(@\S+) (.+)$/.exec(one)
    return who && did[i - 1]?.startsWith(`${who[1]} `) ? who[2]! : one
  }))
  return {
    text: `${words.replace(/^([a-z])/, (letter) => letter.toUpperCase())}${wholeScene ? ", in the whole scene" : ""}.`,
    edit: (show) => ids.reduce((now, id) => editShot(now, id, (one) => repicture({ ...one, length: id === shot.id ? length : one.length }, (picture) => edits.reduce((so, next) => next(so), picture))), show),
  }
}

export const newcomers = (show: Show, scene: Scene) => show.characters.filter(({ id }) => !inScene(scene).includes(id))
