import { Schema, type Node } from "prosemirror-model"
import { EditorState, Plugin, TextSelection, type Transaction } from "prosemirror-state"
import { looksLikeScript, readScript } from "./script.ts"

export const helper = { id: "nessa", name: "Nessa" }
export type BlockKind = "head" | "text" | "said" | "ask"
export type Block = { readonly kind: BlockKind; readonly text: string; readonly who: string | null; readonly ref: string | null }
export type Speaker = { readonly id: string; readonly name: string }
export type Rules = { headFirst: boolean; speakers: () => readonly Speaker[]; fresh: () => string }

const attrs = { ref: { default: null as string | null } }
export const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    head: { group: "block", content: "text*", marks: "", attrs, defining: true, toDOM: () => ["h2", 0] },
    text: { inline: true },
    prose: { group: "block", content: "text*", marks: "", attrs, whitespace: "pre", toDOM: () => ["p", 0] },
    said: { group: "block", content: "text*", marks: "", attrs: { ...attrs, who: { default: null as string | null } }, whitespace: "pre", defining: true, toDOM: () => ["div", 0] },
    ask: { group: "block", content: "text*", marks: "", attrs, whitespace: "pre", defining: true, toDOM: () => ["div", 0] },
  },
  topNode: "doc",
})
const typeOf = { head: schema.nodes.head!, text: schema.nodes.prose!, said: schema.nodes.said!, ask: schema.nodes.ask! }
const kindOf = (node: Node): BlockKind => (node.type === typeOf.head ? "head" : node.type === typeOf.said ? "said" : node.type === typeOf.ask ? "ask" : "text")

export const blockOf = (node: Node): Block => ({ kind: kindOf(node), text: node.textContent, who: (node.attrs.who as string | null | undefined) ?? null, ref: node.attrs.ref as string | null })
export const nodeOf = ({ kind, text, who, ref }: Block) => typeOf[kind].create(kind === "said" ? { ref, who } : { ref }, text ? schema.text(text) : null)
export const blocksIn = (doc: Node): readonly Block[] => Array.from({ length: doc.childCount }, (_, i) => blockOf(doc.child(i)))
export const docOf = (blocks: readonly Block[]) => schema.nodes.doc!.create(null, blocks.length ? blocks.map(nodeOf) : [typeOf.text.create()])

const blank = (kind: BlockKind, who: string | null = null): Block => ({ kind, text: "", who, ref: null })
const first = (name: string) => name.split(" ")[0]!.toLowerCase()
export const named = (speakers: readonly Speaker[], said: string) => {
  const name = said.replace(/^@/, "").trim().toLowerCase()
  return speakers.find((one) => one.name.toLowerCase() === name) ?? speakers.find((one) => first(one.name) === name)
}

export function refsFor(blocks: readonly Block[], fresh: () => string): readonly (string | null)[] {
  const owner = new Map<string, number>()
  blocks.forEach(({ ref, text }, i) => {
    const before = ref === null ? undefined : owner.get(ref)
    if (ref !== null && (before === undefined || (!blocks[before]!.text && text))) owner.set(ref, i)
  })
  return blocks.map(({ ref, text, kind }, i) => (ref !== null && owner.get(ref) === i ? ref : text || kind === "head" ? fresh() : null))
}

export function rulesPlugin(rules: Rules) {
  return new Plugin({
    appendTransaction: (all, _, state) => (all.some(({ docChanged }) => docChanged) ? settled(state, rules) : null),
  })
}

export function settled(state: EditorState, rules: Rules): Transaction | null {
  const tr = state.tr
  const top = state.doc.firstChild!
  if (rules.headFirst && top.type !== typeOf.head) {
    if (top.type === typeOf.text && !top.textContent) tr.setNodeMarkup(0, typeOf.head, { ref: top.attrs.ref })
    else tr.insert(0, nodeOf(blank("head")))
  }
  const refs = refsFor(blocksIn(tr.doc), rules.fresh)
  tr.doc.forEach((node, at, i) => {
    if (node.attrs.ref !== refs[i]) tr.setNodeAttribute(at, "ref", refs[i])
  })
  return tr.docChanged ? tr : null
}

export const start = (blocks: readonly Block[], rules: Rules, more: readonly Plugin[] = []) => {
  const state = EditorState.create({ doc: docOf(blocks), plugins: [...more, rulesPlugin(rules)] })
  const tr = settled(state, rules)
  return tr ? state.apply(tr) : state
}

const place = (state: EditorState) => {
  const { $from, empty } = state.selection
  return { at: $from.index(0), from: $from.parentOffset, start: $from.before(1), node: $from.parent, empty }
}

export function speakersNear(blocks: readonly Block[], at: number, speakers: readonly Speaker[]): readonly string[] {
  let top = at
  while (top > 0 && blocks[top]!.kind !== "head") top -= 1
  let end = at + 1
  while (end < blocks.length && blocks[end]!.kind !== "head") end += 1
  const saying = (some: readonly Block[]) => some.flatMap(({ who, kind }) => (kind === "said" && who ? [who] : []))
  const here = [...saying(blocks.slice(top, at)).reverse(), ...saying(blocks.slice(at + 1, end))]
  const mentioned = speakers.filter(({ name }) => blocks.slice(top, at + 1).some(({ kind, text }) => kind !== "said" && text.toLowerCase().split(/[^\p{L}]+/u).includes(first(name)))).map(({ id }) => id)
  const all = [...here, ...mentioned, ...saying(blocks).reverse(), ...speakers.map(({ id }) => id)]
  return [...new Set(all)].filter((id) => speakers.some((one) => one.id === id))
}

export function replies(blocks: readonly Block[], at: number, speakers: readonly Speaker[]): string | null {
  let top = at
  while (top > 0 && blocks[top]!.kind !== "head") top -= 1
  const { who } = blocks[at]!
  const here = blocks.slice(top, at).flatMap((one) => (one.kind === "said" && one.who && one.who !== who ? [one.who] : []))
  return here[here.length - 1] ?? speakersNear(blocks, at, speakers).find((id) => id !== who && blocks.slice(top, at).some(({ kind, text }) => kind !== "said" && text.toLowerCase().split(/[^\p{L}]+/u).includes(first(speakers.find((one) => one.id === id)!.name)))) ?? null
}

const become = (tr: Transaction, at: number, block: Block) => tr.setNodeMarkup(at, typeOf[block.kind], block.kind === "said" ? { ref: block.ref, who: block.who } : { ref: block.ref })
function below(tr: Transaction, start: number, block: Block) {
  const after = start + tr.doc.nodeAt(start)!.nodeSize
  tr.insert(after, nodeOf(block))
  return tr.setSelection(TextSelection.create(tr.doc, after + 1))
}

export type Press = (state: EditorState, rules: Rules) => Transaction | null

export const enter: Press = (state, rules) => {
  const tr = state.tr
  if (!state.selection.empty) tr.deleteSelection()
  const $from = tr.selection.$from
  const at = $from.index(0)
  const start = $from.before(1)
  const node = $from.parent
  const offset = $from.parentOffset
  const kind = kindOf(node)
  const block = blockOf(node)
  if (!block.text && (kind === "said" || kind === "ask")) return become(tr, start, { ...block, kind: "text", who: null }).scrollIntoView()
  if (!block.text && kind === "text") return tr.scrollIntoView()
  if (kind === "head") {
    if (!offset && at && block.text) return tr.insert(start, nodeOf(blank("text"))).scrollIntoView()
    if (offset === block.text.length || (!offset && !at)) {
      const next = tr.doc.maybeChild(at + 1)
      if (next && kindOf(next) === "text" && !next.textContent) return tr.setSelection(TextSelection.create(tr.doc, start + node.nodeSize + 1)).scrollIntoView()
      return below(tr, start, blank("text")).scrollIntoView()
    }
    return tr.split($from.pos, 1, [{ type: typeOf.text }]).scrollIntoView()
  }
  const cued = kind === "text" && offset === block.text.length && block.text === block.text.toUpperCase() ? named(rules.speakers(), block.text) : undefined
  if (cued) {
    tr.delete(start + 1, start + 1 + node.content.size)
    return become(tr, start, { ...block, kind: "said", who: cued.id }).scrollIntoView()
  }
  if (offset < block.text.length) return tr.split($from.pos).scrollIntoView()
  const who = kind === "said" ? replies(blocksIn(tr.doc), at, rules.speakers()) : null
  return below(tr, start, who ? blank("said", who) : blank("text")).scrollIntoView()
}

export const tab: Press = (state, rules) => {
  const { at, start, node, from, empty } = place(state)
  const block = blockOf(node)
  const speakers = rules.speakers()
  if (!empty || !speakers.length) return null
  const near = speakersNear(blocksIn(state.doc), at, speakers)
  if (block.kind === "said") {
    if (block.text) return null
    return become(state.tr, start, { ...block, who: near[(near.indexOf(block.who!) + 1) % near.length]! })
  }
  if (block.kind === "head" || block.kind === "ask" || from < block.text.length) return null
  return block.text ? below(state.tr, start, blank("said", near[0]!)).scrollIntoView() : become(state.tr, start, { ...block, kind: "said", who: near[0]! })
}

export const untab: Press = (state) => {
  const { at, start, node } = place(state)
  const block = blockOf(node)
  return block.kind === "text" || (block.kind === "head" && !at) ? null : become(state.tr, start, { ...block, kind: "text", who: null })
}

export const backspace: Press = (state, rules) => {
  const { at, start, node, from, empty } = place(state)
  if (!empty || from) return null
  const block = blockOf(node)
  if (block.kind !== "text" && (block.kind !== "head" || at > 0)) return become(state.tr, start, { ...block, kind: "text", who: null })
  if (!at) return null
  const before = state.doc.child(at - 1)
  const tr = state.tr
  if (!before.textContent && !(rules.headFirst && at === 1)) return tr.delete(start - before.nodeSize, start).scrollIntoView()
  return tr.join(start).scrollIntoView()
}

export function atEnd(state: EditorState): Transaction {
  const tr = state.tr
  const last = blockOf(tr.doc.lastChild!)
  if (last.text) tr.insert(tr.doc.content.size, nodeOf(blank("text")))
  return tr.setSelection(TextSelection.create(tr.doc, tr.doc.content.size - 1)).scrollIntoView()
}

export const turn = (state: EditorState, kind: BlockKind, who: string | null = null, text?: string): Transaction => {
  const { start, node } = place(state)
  const tr = state.tr
  if (text !== undefined) tr.insertText(text, start + 1, start + 1 + node.content.size)
  return become(tr, start, { ...blockOf(node), kind, who })
}

export function question(state: EditorState, from: number): Transaction {
  const { start, node, from: to } = place(state)
  const tr = state.tr.delete(start + 1 + from, start + 1 + to)
  const left = blockOf(tr.doc.nodeAt(start)!)
  if (left.text || left.kind === "head") return below(tr, start, { ...blank("ask") }).scrollIntoView()
  become(tr, start, { ...blockOf(node), kind: "ask", who: null })
  return tr.setSelection(TextSelection.create(tr.doc, start + 1)).scrollIntoView()
}

export function answered(state: EditorState, ref: string, blocks: readonly Block[]): Transaction | null {
  let at = -1
  state.doc.forEach((node, spot) => {
    if (node.type === typeOf.ask && node.attrs.ref === ref) at = spot
  })
  if (at < 0) return null
  const nodes = (blocks.length ? blocks : [blank("text")]).map((block) => nodeOf({ ...block, ref: null }))
  const tr = state.tr.replaceWith(at, at + state.doc.nodeAt(at)!.nodeSize, nodes)
  return tr.setSelection(TextSelection.create(tr.doc, at + nodes.reduce((sum, node) => sum + node.nodeSize, 0) - 1)).scrollIntoView()
}

const opening = /^(?:#+|int\.|ext\.|int\.?\/ext\.|scene:)\s$/i
export function typed(state: EditorState, rules: Rules, text: string): Transaction | null {
  const { from, node, empty } = place(state)
  const block = blockOf(node)
  if (!empty || text !== " " || block.kind === "head" || block.kind === "ask") return null
  const before = `${block.text.slice(0, from)} `
  if (before.toLowerCase() === `@${helper.id} `) return question(state, 0)
  const rest = block.text.slice(from)
  const one = /^@?[^:@]{1,40}: $/u.test(before) ? named(rules.speakers(), before.slice(0, -2)) : undefined
  const kind = block.kind === "text" && opening.test(before) ? "head" : one ? "said" : null
  if (!kind) return null
  const tr = turn(state, kind, one?.id ?? null, rest)
  return tr.setSelection(TextSelection.create(tr.doc, place(state).start + 1))
}

export function fromText(text: string, speak: (name: string) => string | null): readonly Block[] {
  const line = (kind: BlockKind, words: string, who: string | null = null): Block => ({ kind, text: words, who, ref: null })
  const rows = text.replace(/\r\n?/g, "\n").split("\n").map((row) => row.trim()).filter(Boolean)
  const asked = new RegExp(`^@${helper.id}\\s+`, "i")
  const asks = (blocks: readonly Block[]) => blocks.map((one) => (one.kind === "text" && asked.test(one.text) ? line("ask", one.text.replace(asked, "")) : one))
  if (!looksLikeScript(text)) return asks(rows.map((row) => line("text", row)))
  return asks(readScript(text).flatMap(({ name, what, shots }, i) => [
    ...(i || name !== "Scene 1" || /^\W*scene 1\b/i.test(rows[0]!) ? [line("head", name)] : []),
    ...(what ? [line("text", what)] : []),
    ...shots.flatMap(({ what, line: said }) => {
      const who = said && speak(said.who)
      return [
        ...(said && what === `${said.who.split(" ")[0]}, close` ? [] : [line("text", what)]),
        ...(said ? [who ? line("said", said.text, who) : line("text", `${said.who}: ${said.text}`)] : []),
      ]
    }),
  ]))
}

export const toText = (blocks: readonly Block[], nameOf: (who: string) => string) =>
  blocks.filter(({ text }) => text).map(({ kind, text, who }) => (kind === "head" ? `# ${text}` : kind === "ask" ? `@${helper.id} ${text}` : kind === "said" && who ? `${nameOf(who)}: ${text}` : text)).join("\n\n")

export function put(state: EditorState, blocks: readonly Block[]): Transaction {
  const tr = state.tr
  if (!state.selection.empty) tr.deleteSelection()
  if (!blocks.length) return tr
  if (blocks.length === 1 && blocks[0]!.kind === "text") return tr.insertText(blocks[0]!.text).scrollIntoView()
  const { $from } = tr.selection
  const here = blockOf($from.parent)
  const nodes = blocks.map((block) => nodeOf({ ...block, ref: null }))
  const size = nodes.reduce((sum, node) => sum + node.nodeSize, 0)
  let at = $from.after(1)
  if (!here.text && (here.kind !== "head" || blocks[0]!.kind === "head")) {
    at = $from.before(1)
    if (here.ref && blocks[0]!.kind === "head") nodes[0] = nodeOf({ ...blocks[0]!, ref: here.ref })
    tr.replaceWith(at, $from.after(1), nodes)
  } else if (here.text && !$from.parentOffset) tr.insert((at = $from.before(1)), nodes)
  else {
    if ($from.parentOffset < here.text.length) tr.split($from.pos, 1, here.kind === "head" ? [{ type: typeOf.text }] : undefined)
    tr.insert(at = tr.doc.resolve($from.pos).after(1), nodes)
  }
  return tr.setSelection(TextSelection.create(tr.doc, at + size - 1)).scrollIntoView()
}

export function takeOut(state: EditorState): { cut: readonly Block[]; tr: Transaction } | null {
  const { from, to, empty } = state.selection
  if (empty) return null
  const cut: Block[] = []
  state.doc.nodesBetween(from, to, (node, at) => {
    if (!node.isTextblock) return true
    const text = node.textBetween(Math.max(0, from - at - 1), Math.min(node.content.size, to - at - 1))
    if (text) cut.push({ ...blockOf(node), text, ref: null })
    return false
  })
  const tr = state.tr.deleteSelection()
  const { $from } = tr.selection
  if (!$from.parent.content.size && $from.index(0) && tr.doc.childCount > 1) {
    const at = $from.before(1)
    tr.delete(at, at + $from.parent.nodeSize)
  }
  return cut.length ? { cut, tr: tr.scrollIntoView() } : null
}

export const words = (blocks: readonly Block[]) => blocks.reduce((sum, { kind, text }) => sum + (kind === "ask" ? 0 : text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0), 0)

export function shownAs(state: EditorState, blocks: readonly Block[]): Transaction | null {
  const refs = new Map<number, string | null>()
  let next = 0
  const same = blocksIn(state.doc).every(({ kind, text, who }, i) => {
    const wanted = blocks[next]
    if (wanted && kind === wanted.kind && text === wanted.text && who === wanted.who) refs.set(i, blocks[next++]!.ref)
    else return !text
    return true
  }) && next === blocks.length
  const tr = state.tr
  if (same) {
    state.doc.forEach((node, at, i) => {
      if (refs.has(i) && node.attrs.ref !== refs.get(i)) tr.setNodeAttribute(at, "ref", refs.get(i))
    })
    return tr.docChanged ? tr : null
  }
  const doc = docOf(blocks)
  const from = state.doc.content.findDiffStart(doc.content)
  if (from === null) return null
  let { a, b } = state.doc.content.findDiffEnd(doc.content)!
  const over = from - Math.min(a, b)
  if (over > 0) [a, b] = [a + over, b + over]
  tr.replace(from, a, doc.slice(from, b))
  if (!tr.doc.eq(doc)) tr.replaceWith(0, tr.doc.content.size, doc.content)
  return tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(b, tr.doc.content.size)), -1))
}
