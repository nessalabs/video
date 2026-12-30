import assert from "node:assert/strict"
import { test } from "node:test"
import { TextSelection, type EditorState } from "prosemirror-state"
import { answered, atEnd, backspace, blocksIn, enter, fromText, put, question, shownAs, start, tab, takeOut, toText, turn, typed, untab, words, type Block, type Press, type Rules } from "./page.ts"

const speakers = [{ id: "m", name: "Mara Voss" }, { id: "j", name: "June Voss" }]
let made = 0
const rules = (headFirst: boolean): Rules => ({ headFirst, speakers: () => speakers, fresh: () => `n${(made += 1)}` })
const block = (kind: Block["kind"], text: string, who: string | null = null, ref: string | null = null): Block => ({ kind, text, who, ref })

type Keys = { enter: Press; tab: Press; untab: Press; backspace: Press }
const keys: Keys = { enter, tab, untab, backspace }
const letters = (blocks: readonly Block[]) => blocks.map(({ text }) => text).join("")

function broken(before: EditorState, name: string, after: EditorState, headFirst: boolean): string | null {
  const [was, now] = [blocksIn(before.doc), blocksIn(after.doc)]
  const refs = now.flatMap(({ ref }) => (ref ? [ref] : []))
  if (headFirst && now[0]!.kind !== "head") return "a script starts with a scene"
  if (new Set(refs).size !== refs.length || now.some(({ text, ref }) => text && !ref)) return "every written block is told apart"
  if (now.some(({ kind, who }) => (kind === "said") !== (who !== null))) return "every line has a speaker, and nothing else does"
  if (!after.selection.$from.parent.isTextblock) return "the caret is in a block"
  if (Object.hasOwn(keys, name) && letters(was) !== letters(now)) return "keys lose no words"
  if (Object.hasOwn(keys, name) && was.filter(({ text, ref }) => text && !refs.includes(ref!)).length > Number(name === "backspace")) return "words keep their identity"
  if (Object.hasOwn(keys, name) && now.some(({ text, ref }) => { const old = was.find((one) => one.ref === ref && ref); return old && !old.text.includes(text) && !text.includes(old.text) })) return "words keep their identity"
  if (name === "question" && (letters(was) !== letters(now) || now[after.selection.$from.index(0)]!.kind !== "ask")) return "asking loses no words"
  if (Object.hasOwn(keys, name) && now.length > was.length + 1) return "a key adds one block"
  return null
}

function explore(presses: Keys, headFirst: boolean) {
  const own = rules(headFirst)
  const seen = new Set<string>()
  const key = (state: EditorState) => JSON.stringify([blocksIn(state.doc).map(({ kind, text, who }) => [kind, text, who]), state.selection.from])
  let edge = [start([], own), start([block("head", "a"), block("text", "b"), block("said", "c", "m"), block("said", "d", "j")], own), start([block("head", "a"), block("ask", "b"), block("text", "c")], own)]
  while (edge.length) {
    const next: EditorState[] = []
    for (const state of edge) {
      const spots: number[] = []
      state.doc.forEach((node, at) => spots.push(at + 1, at + 1 + node.content.size))
      const moves: [string, EditorState][] = [
        ...Object.entries(presses).map(([name, press]): [string, EditorState] => [name, state.applyTransaction((press as Press)(state, own) ?? state.tr).state]),
        ["type", state.apply(state.tr.insertText("x"))],
        ["scene", state.apply(turn(state, "head"))],
        ["question", state.apply(question(state, state.selection.$from.parentOffset))],
        ["cut", state.apply(state.tr.setSelection(TextSelection.create(state.doc, spots[0]!, spots[spots.length - 1]!)).deleteSelection())],
        ...spots.map((at): [string, EditorState] => ["click", state.apply(state.tr.setSelection(TextSelection.create(state.doc, at)))]),
      ]
      for (const [name, after] of moves) {
        const problem = broken(state, name, after, headFirst)
        if (problem) return { states: seen.size, problem }
        const id = key(after)
        if (after.doc.childCount > 4 || after.doc.textContent.length > 4 || /xx/.test(id) || seen.has(id)) continue
        seen.add(id)
        next.push(after)
      }
    }
    edge = next
  }
  return { states: seen.size, problem: null }
}

for (const headFirst of [true, false]) test(`every way of writing a small ${headFirst ? "script" : "story"} keeps the rules`, () => {
  const { states, problem } = explore(keys, headFirst)
  assert.equal(problem, null)
  assert(states > 1500, `${states} states`)
})

const faults: [string, Partial<Keys>][] = [
  ["keys lose no words", { backspace: (state, own) => { const at = state.selection.$from.before(1); return at && !state.selection.$from.parentOffset ? state.tr.delete(at, at + state.selection.$from.parent.nodeSize) : backspace(state, own) } }],
  ["every line has a speaker, and nothing else does", { tab: (state) => turn(state, "said", null) }],
  ["a key adds one block", { enter: (state, own) => { const tr = enter(state, own); return tr && tr.insert(tr.doc.content.size, tr.doc.child(0).type.create()) } }],
]
faults.push(["words keep their identity", { enter: (state, own) => { const tr = enter(state, own); return tr && state.doc.childCount > 1 ? tr.setNodeAttribute(0, "ref", "other") : tr } }])
for (const [rule, fault] of faults) test(`the search notices when it breaks: ${rule}`, () => assert.equal(explore({ ...keys, ...fault }, true).problem, rule))

const own = rules(true)
const press = (state: EditorState, ...all: (Press | string)[]) => all.reduce<EditorState>((now, one) => {
  if (typeof one !== "string") return now.apply(one(now, own) ?? now.tr)
  return [...one].reduce((at, letter) => at.apply(typed(at, own, letter) ?? at.tr.insertText(letter)), now)
}, state)
const shown = (state: EditorState) => blocksIn(state.doc).map(({ kind, text, who }) => (kind === "said" ? `${who}: ${text}` : kind === "head" ? `# ${text}` : text))

test("a scene is written without leaving the keys", () => {
  assert.deepEqual(shown(press(start([], own), "The stairs", enter, "The lamp is off.", enter, tab, "Who is there?", enter, "Hi", enter)), ["# The stairs", "The lamp is off.", "m: Who is there?", "Hi", ""])
  assert.deepEqual(shown(press(start([], own), "The stairs", enter, "June: It was me.", enter, "Mara: I know.", enter, "Go on.", enter, enter, "She leaves.", enter, "int. The pier")), ["# The stairs", "j: It was me.", "m: I know.", "j: Go on.", "She leaves.", "# The pier"])
  assert.deepEqual(shown(press(start([], own), "A", enter, tab, tab)), ["# A", "j: "])
})

test("pasted words keep their shape, and copied ones come back", () => {
  const speak = (name: string) => speakers.find((one) => one.name.startsWith(name))?.id ?? null
  assert.deepEqual(fromText("One.\n\nTwo.", speak).map(({ kind, text }) => [kind, text]), [["text", "One."], ["text", "Two."]])
  const all = [block("head", "The pier"), block("text", "Night."), block("said", "Who is there?", "m"), block("text", "The lamp."), block("said", "Me.", "j"), block("head", "The boat"), block("text", "Dawn.")]
  const name = (who: string) => speakers.find(({ id }) => id === who)!.name.split(" ")[0]!
  assert.deepEqual(fromText(toText(all, name), speak), all)
  assert.deepEqual(fromText(toText(all.slice(2, 5), name), speak), all.slice(2, 5))
})

test("a character's name in capitals starts their line", () => assert.deepEqual(shown(press(start([], own), "A", enter, "MARA", enter, "Go.")), ["# A", "m: Go."]))

const everywhere = (state: EditorState) => {
  const spots: EditorState[] = []
  state.doc.forEach((node, at) => {
    for (let i = 0; i <= node.content.size; i++) spots.push(state.apply(state.tr.setSelection(TextSelection.create(state.doc, at + 1 + i))))
  })
  return spots
}
const small = [[block("head", "ab"), block("text", "cd"), block("said", "ef", "m")], [block("head", ""), block("text", "")], [block("head", ""), block("said", "", "j"), block("head", "gh")]]
const added = [[block("text", "1")], [block("text", "1"), block("text", "2")], [block("said", "1", "j")], [block("head", "1"), block("text", "2"), block("said", "3", "m")]]

test("words put anywhere land there, in order, and nothing else changes", () => {
  for (const page of small) for (const state of everywhere(start(page, own))) for (const more of added) {
    const { $from } = state.selection
    const all = blocksIn(state.doc)
    const ahead = letters(all.slice(0, $from.index(0))) + $from.parent.textContent.slice(0, $from.parentOffset)
    const after = state.apply(put(state, more))
    assert.equal(letters(blocksIn(after.doc)), ahead + letters(more) + letters(all).slice(ahead.length))
    assert.equal(blocksIn(after.doc)[0]!.kind, "head")
    for (const one of more) assert(more.length === 1 && one.kind === "text" ? true : blocksIn(after.doc).some(({ kind, text, who }) => kind === one.kind && text === one.text && who === one.who))
    assert.equal(after.selection.$from.parent.textContent.slice(0, after.selection.$from.parentOffset).slice(-1), letters(more).slice(-1))
  }
})

test("what is set aside is exactly what was selected, and the page loses only that", () => {
  const state = start(small[0]!, own)
  for (let from = 1; from < state.doc.content.size; from++) for (let to = from + 1; to < state.doc.content.size; to++) {
    const picked = state.apply(state.tr.setSelection(TextSelection.between(state.doc.resolve(from), state.doc.resolve(to))))
    const out = takeOut(picked)
    const text = picked.doc.textBetween(picked.selection.from, picked.selection.to)
    if (!out) {
      assert.equal(text, "")
      continue
    }
    const left = letters(blocksIn(picked.apply(out.tr).doc))
    assert.equal(letters(out.cut), text)
    assert.equal(left.length + text.length, 6)
  }
})

test("a page shows what it is given, from any page before it", () => {
  const ways = [...small.map((page) => blocksIn(start(page, own).doc)), blocksIn(start([block("head", "ab"), block("text", "cx"), block("text", "cd")], own).doc)]
  for (const one of ways) for (const two of ways) for (const state of everywhere(start(one, own))) {
    const wanted = two.filter(({ kind, text }) => kind === "head" || text)
    const tr = shownAs(state, wanted)
    const after = tr ? state.apply(tr) : state
    assert.deepEqual(blocksIn(after.doc).filter(({ kind, text }) => kind === "head" || text), wanted)
  }
})

test("an empty block being written stays, though nothing else knows of it yet", () => {
  const full = blocksIn(start([block("head", "ab"), block("text", "cd"), block("said", "ef", "m")], own).doc)
  for (const empty of [block("head", ""), block("text", ""), block("said", "", "j")]) for (let at = 0; at <= full.length; at++) {
    const state = start([...full.slice(0, at), empty, ...full.slice(at)], own)
    const tr = shownAs(state, full)
    assert.equal(blocksIn((tr ? state.apply(tr) : state).doc).length, state.doc.childCount)
  }
  assert.deepEqual(shown(press(start([], own), "A", enter, "b", enter, enter, enter, "# c")), ["# A", "b", "# c"])
})

test("words are counted", () => assert.equal(words([block("text", "Mara’s boat, at 5 o'clock.")]), 5))

test("@nessa and a space starts a question, and only at the start of a paragraph or a line", () => {
  assert.deepEqual(blocksIn(press(start([], own), "A", enter, "@nessa what now?").doc).map(({ kind, text }) => [kind, text]), [["head", "A"], ["ask", "what now?"]])
  assert.deepEqual(blocksIn(press(start([], own), "A", enter, "@Nessa Mara: who?").doc)[1]!.text, "Mara: who?")
  assert.equal(blocksIn(press(start([], own), "A", enter, "I met @nessa once").doc)[1]!.kind, "text")
  const before = press(start([block("head", "A"), block("text", "Mara walks.")], own), "")
  const front = before.apply(before.tr.setSelection(TextSelection.create(before.doc, 4)))
  assert.deepEqual(blocksIn(press(front, "@nessa ").doc).map(({ kind, text }) => [kind, text]), [["head", "A"], ["text", "Mara walks."], ["ask", ""]])
})

test("an option takes the question's place, and nothing else moves", () => {
  for (const at of [1, 2, 3]) for (const more of added) {
    const page = [block("head", "ab"), block("text", "cd"), block("said", "ef", "m")]
    const state = start([...page.slice(0, at), block("ask", "why", null, "q"), ...page.slice(at)], own)
    const after = blocksIn(state.apply(answered(state, "q", more)!).doc).map(({ kind, text, who }) => [kind, text, who])
    assert.deepEqual(after, [...page.slice(0, at), ...more, ...page.slice(at)].map(({ kind, text, who }) => [kind, text, who]))
    assert.equal(answered(state, "gone", more), null)
  }
  const state = start([block("head", "ab"), block("ask", "why", null, "q")], own)
  assert.deepEqual(blocksIn(state.apply(answered(state, "q", [])!).doc).map(({ kind, text }) => [kind, text]), [["head", "ab"], ["text", ""]])
})

test("writing goes on below the last words, in one empty block", () => {
  for (const page of [[block("head", "a")], [block("head", "a"), block("said", "b", "m")], [block("head", "a"), block("ask", "b", null, "q")], [block("head", "a"), block("text", "")], [block("head", "")]]) {
    const state = start(page, own)
    const once = state.apply(atEnd(state))
    const all = blocksIn(once.doc)
    assert.equal(all[all.length - 1]!.text, "")
    assert.equal(all.length, page.length + (page[page.length - 1]!.text ? 1 : 0))
    assert.equal(once.selection.$from.index(0), all.length - 1)
    assert.deepEqual(blocksIn(once.apply(atEnd(once)).doc), all)
  }
})

test("a copied question comes back a question, and is not counted as words", () => {
  const all = [block("text", "One."), block("ask", "what now?")]
  assert.deepEqual(fromText(toText(all, () => ""), () => null), all)
  assert.equal(words(all), 1)
})
