export type ScriptLine = { who: string; text: string }
export type ScriptShot = { what: string; line: ScriptLine | null }
export type ScriptScene = { name: string; what: string; shots: readonly ScriptShot[] }

type Open = { name: string; what: string; shots: { what: string; line: ScriptLine | null }[] }

const place = /^(?:INT|EXT|EST|I\/E|INT\.?\/EXT)[. ]\s*(.+)$/i
const counted = /^(scene\s+)?(\d{1,3})(?![\p{L}\d])\s*([.):–-])?\s*(.*)$/iu
const labelled = /^(\d{1,3})([A-Z])(?![\p{L}\d])[.):]?\s*(.*)$/u
const spoken = /^@?(\p{Lu}[\p{L}'’.-]*(?: \p{Lu}[\p{L}'’.-]*){0,2})\s*(?:\([^)]*\))?\s*:\s*(\S.*)$/u
const cue = /^@?(\p{Lu}[\p{Lu}\d'’.-]*(?: [\p{Lu}\d'’.-]+){0,2})\s*(?:\([^)]*\)\s*)*$/u
const change = /^(?:FADE|CUT|DISSOLVE|SMASH|MATCH|WIPE)\b[\p{Lu} ]*[:.]?$/u

const tidy = (name: string) => (name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (all) => all.toUpperCase()) : name)
const sentence = (text: string) => (text === text.toUpperCase() ? text.toLowerCase().replace(/^\p{L}/u, (letter) => letter.toUpperCase()) : text)

export function readScript(text: string): readonly ScriptScene[] {
  const scenes: Open[] = []
  const rows = text.replace(/\r\n?/g, "\n").split("\n").map((row) => row.trim())
  let speaker: string | null = null
  let saying: ScriptLine | null = null
  let paragraph: { add: (text: string) => void } | null = null
  let number = 0

  const scene = () => scenes[scenes.length - 1] ?? open("Scene 1", "")
  const open = (name: string, what: string) => {
    const next: Open = { name, what, shots: [] }
    scenes.push(next)
    paragraph = null
    speaker = null
    return next
  }
  const say = (who: string, words: string) => {
    const { shots } = scene()
    const line = { who: tidy(who), text: words }
    const last = shots[shots.length - 1]
    if (last && !last.line) last.line = line
    else shots.push({ what: `${line.who.split(" ")[0]}, close`, line })
    paragraph = null
    return line
  }

  rows.forEach((row, i) => {
    if (!row) {
      speaker = null
      saying = null
      paragraph = null
      return
    }
    if (speaker) {
      if (/^\([^)]*\)$/.test(row)) return
      if (saying) saying.text += ` ${row}`
      else saying = say(speaker, row)
      return
    }
    if (change.test(row)) return
    const inside = place.exec(row)
    if (inside) {
      const [where, ...when] = inside[1]!.split(/\s+[-–—]\s+/)
      open(sentence(where!), when.length ? `${sentence(when.join(", "))}.` : "")
      number = scenes.length
      return
    }
    const heading = /^#{1,6}\s+(.+)$/.exec(row)?.[1]
    const count = counted.exec(heading ?? row)
    if (count && (count[1] || count[3] || heading || Number(count[2]) === number + 1)) {
      number = Number(count[2])
      const inner = place.exec(count[4]!)
      open(sentence(inner?.[1] ?? count[4]!) || `Scene ${number}`, "")
      return
    }
    if (heading) {
      open(heading, "")
      number = scenes.length
      return
    }
    const label = labelled.exec(row)
    if (label) {
      const shot = { what: label[3]!, line: null }
      scene().shots.push(shot)
      paragraph = { add: (more) => (shot.what += ` ${more}`) }
      return
    }
    const said = spoken.exec(row)
    if (said) {
      say(said[1]!, said[2]!)
      return
    }
    const name = cue.exec(row)
    if (name && rows[i + 1]) {
      speaker = name[1]!
      saying = null
      return
    }
    if (paragraph) return paragraph.add(row)
    const now = scene()
    if (!now.what && !now.shots.length) {
      now.what = row
      paragraph = { add: (more) => (now.what += ` ${more}`) }
    } else {
      const shot = { what: row, line: null }
      now.shots.push(shot)
      paragraph = { add: (more) => (shot.what += ` ${more}`) }
    }
  })
  return scenes
}

export const looksLikeScript = (text: string) => readScript(text).some(({ shots }) => shots.length > 0) || /^\s*(?:#|(?:scene\s+)?\d+[.):]?\s|(?:int|ext)\b)/i.test(text)
