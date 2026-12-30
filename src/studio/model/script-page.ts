import type { Block } from "./page.ts"

export type PageLine = { readonly who: string; readonly text: string }
export type PageShot = { readonly id: string; readonly what: string; readonly line: PageLine | null }
export type PageScene = { readonly id: string; readonly name: string; readonly what: string; readonly shots: readonly PageShot[] }

const whatOf = (scene: string) => `${scene}/what`
const lineOf = (shot: string) => `${shot}/line`
const unseen = ({ what, line }: PageShot) => !what && !line?.text

export const blocksOf = (scenes: readonly PageScene[]): readonly Block[] => scenes.flatMap(({ id, name, what, shots }) => [
  { kind: "head", text: name, who: null, ref: id } as const,
  ...(what ? [{ kind: "text", text: what, who: null, ref: whatOf(id) } as const] : []),
  ...shots.flatMap((shot): Block[] => [
    ...(shot.what ? [{ kind: "text", text: shot.what, who: null, ref: shot.id } as const] : []),
    ...(shot.line?.text ? [{ kind: "said", text: shot.line.text, who: shot.line.who, ref: lineOf(shot.id) } as const] : []),
  ]),
])

type Open = { id: string; name: string; what: string; shots: PageShot[]; before: PageScene | undefined; known: boolean }

export function scenesOf(blocks: readonly Block[], before: readonly PageScene[], fresh: () => string): readonly PageScene[] {
  const shots = new Map(before.flatMap((scene) => scene.shots.map((shot) => [shot.id, shot] as const)))
  const seen = new Set(blocks.flatMap(({ ref, text }) => (ref && text && shots.has(ref) ? [ref] : [])))
  const used = new Set<string>()
  const taken = (id: string | null, all: { has: (id: string) => boolean }) => {
    const free = id && all.has(id) && !used.has(id) ? id : fresh()
    used.add(free)
    return free
  }
  const scenes: Open[] = []
  const open = (ref: string | null, name: string) => {
    const known = before.find(({ id }) => id === ref && !used.has(id))
    scenes.push({ id: taken(ref, { has: (id) => id === known?.id }), name, what: "", shots: [], before: known, known: !!known })
  }
  blocks.forEach(({ kind, text, who, ref }, i) => {
    if (kind === "head") return open(ref, text)
    if (!text) return
    if (!scenes.length) open(null, "")
    const scene = scenes[scenes.length - 1]!
    const last = scene.shots[scene.shots.length - 1]
    if (kind === "text") {
      if (!scene.what && !last && !shots.has(ref ?? "")) scene.what = text
      else scene.shots.push({ id: taken(ref, shots), what: text, line: null })
      return
    }
    const own = ref?.endsWith("/line") ? ref.slice(0, -5) : null
    const line = { who: who!, text }
    const beside = blocks.slice(0, i).reverse().find((one) => one.text || one.kind === "head")
    if (last && !last.line && beside?.kind === "text" && (last.id === own || !own || !shots.has(own) || seen.has(own))) scene.shots[scene.shots.length - 1] = { ...last, line }
    else scene.shots.push({ id: taken(own && !seen.has(own) ? own : null, shots), what: "", line })
  })
  return scenes.filter(({ known, name, what, shots }) => known || name || what || shots.length).map(({ before: was, known: _, ...scene }) => {
    const hidden = was?.shots.filter((shot) => unseen(shot) && !used.has(shot.id)) ?? []
    const kept: PageShot[] = [...scene.shots]
    for (const shot of hidden) {
      const ahead = was!.shots.slice(0, was!.shots.indexOf(shot)).map(({ id }) => id).reverse()
      const at = Math.max(-1, ...ahead.slice(0, 1).map((id) => kept.findIndex((one) => one.id === id)))
      kept.splice(at < 0 && ahead.length ? kept.length : at + 1, 0, { ...shot, line: null })
    }
    return { ...scene, shots: kept }
  })
}

export type Part = { readonly id: string; readonly name: string; readonly what: string; readonly happens: readonly string[] }
export type Story = { readonly lines: readonly string[]; readonly parts: readonly Part[] }

export const storyBlocks = ({ lines, parts }: Story): readonly Block[] => [
  ...lines.map((text, i) => ({ kind: "text", text, who: null, ref: `line-${i}` }) as const),
  ...parts.flatMap(({ id, name, what, happens }): Block[] => [
    { kind: "head", text: name, who: null, ref: id },
    ...(what ? [{ kind: "text", text: what, who: null, ref: whatOf(id) } as const] : []),
    ...happens.map((text, i) => ({ kind: "text", text, who: null, ref: `${id}/${i}` }) as const),
  ]).filter(({ kind, text }) => kind === "head" || text),
].filter(({ kind, text }) => kind === "head" || text)

export function storyOf(blocks: readonly Block[], before: Story, fresh: () => string): Story {
  const lines: string[] = []
  const parts: { id: string; name: string; what: string; happens: string[]; known: boolean }[] = []
  const used = new Set<string>()
  for (const { kind, text, ref } of blocks) {
    if (kind === "head") {
      const known = !!ref && before.parts.some(({ id }) => id === ref) && !used.has(ref)
      const id = known ? ref : fresh()
      used.add(id)
      parts.push({ id, name: text, what: "", happens: [], known })
      continue
    }
    const part = parts[parts.length - 1]
    if (!text) continue
    if (!part) lines.push(text)
    else if (!part.what && !part.happens.length && !/\/\d+$/.test(ref ?? "")) part.what = text
    else part.happens.push(text)
  }
  return { lines, parts: parts.filter(({ known, name, what, happens }) => known || name || what || happens.length).map(({ known: _, ...part }) => part) }
}

export type PageAsk = { readonly id: string; readonly text: string; readonly after: string | null }
export function asksOn(page: readonly Block[], shown: readonly Block[]): readonly PageAsk[] {
  const asks: PageAsk[] = []
  let next = 0
  for (const { kind, text, who, ref } of page) {
    const one = shown[next]
    if (kind === "ask") {
      if (text && ref) asks.push({ id: ref, text, after: shown[next - 1]?.ref ?? null })
    } else if (one && one.kind === kind && one.text === text && one.who === who) next += 1
  }
  return asks
}
export const withAsks = (shown: readonly Block[], asks: readonly PageAsk[]): readonly Block[] => {
  if (!asks.length) return shown
  const below = (after: string | null) => asks.filter((one) => one.after === after).map(({ id, text }): Block => ({ kind: "ask", text, who: null, ref: id }))
  return [...below(null), ...shown.flatMap((one) => [one, ...(one.ref ? below(one.ref) : [])])]
}
export const saidOn = (page: readonly Block[]) => page.filter(({ kind }) => kind !== "ask")
