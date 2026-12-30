import assert from "node:assert/strict"
import { test } from "node:test"
import type { Block } from "./page.ts"
import { asksOn, blocksOf, saidOn, scenesOf, storyBlocks, storyOf, type PageScene, type Story, withAsks } from "./script-page.ts"

let made = 0
const fresh = () => `n${(made += 1)}`
const before: readonly PageScene[] = [
  { id: "s1", name: "Pier", what: "Dusk", shots: [{ id: "a", what: "both", line: { who: "m", text: "hi" } }, { id: "h", what: "", line: null }, { id: "b", what: "", line: { who: "j", text: "yes" } }] },
  { id: "s2", name: "Boat", what: "", shots: [{ id: "c", what: "sea", line: null }] },
]
const plain = (blocks: readonly Block[]) => blocks.filter(({ kind, text }) => kind === "head" || text).map(({ kind, text, who }) => [kind, text, who])
const pool: readonly Block[] = [
  ...blocksOf(before),
  { kind: "head", text: "New", who: null, ref: "x1" },
  { kind: "text", text: "walks", who: null, ref: "x2" },
  { kind: "said", text: "oh", who: "m", ref: "x3" },
  { kind: "text", text: "", who: null, ref: null },
  { kind: "said", text: "", who: "j", ref: null },
]

function broken(blocks: readonly Block[], apply: typeof scenesOf): string | null {
  const scenes = apply(blocks, before, fresh)
  const shown = blocksOf(scenes)
  const written = blocks[0]?.kind === "head" || !blocks.some(({ text }) => text) ? blocks : [{ kind: "head", text: "", who: null, ref: null } as const, ...blocks]
  const ids = scenes.flatMap(({ id, shots }) => [id, ...shots.map((one) => one.id)])
  if (JSON.stringify(plain(shown)) !== JSON.stringify(plain(written.filter(({ kind }, i) => kind === "head" || written.slice(0, i).some((one) => one.kind === "head"))))) return "the page says the same afterwards"
  if (new Set(ids).size !== ids.length) return "every scene and shot is told apart"
  for (const { ref, text } of blocks) if (ref && text && before.some((scene) => scene.shots.some(({ id }) => id === ref)) && !scenes.some((scene) => scene.shots.some((shot) => shot.id === ref && shot.what === text))) return "a shot keeps its picture"
  if (scenes.some(({ id }) => id === "s1") && !ids.includes("h")) return "a shot with no words stays"
  const again = apply(shown, scenes, fresh)
  if (JSON.stringify(again) !== JSON.stringify(scenes)) return "reading it again changes nothing"
  return null
}

function search(apply: typeof scenesOf): { problems: ReadonlySet<string>; pages: number } {
  const problems = new Set<string>()
  let pages = 0
  const grow = (page: readonly Block[]) => {
    pages += 1
    const problem = broken(page, apply)
    if (problem) problems.add(problem)
    if (page.length < 4) for (const block of pool) if (!block.ref || !page.includes(block)) grow([...page, block])
  }
  for (const head of pool.filter(({ kind }) => kind === "head")) grow([head])
  return { problems, pages }
}

test("every small page becomes scenes and shots, and back", () => {
  const { problems, pages } = search(scenesOf)
  assert.deepEqual([...problems], [])
  assert(pages > 2500, `${pages} pages`)
})

const faults: [string, typeof scenesOf][] = [
  ["the page says the same afterwards", (blocks, was, id) => scenesOf(blocks.filter(({ text }) => text !== "oh"), was, id)],
  ["a shot keeps its picture", (blocks, was, id) => scenesOf(blocks.map((one) => (one.ref === "c" ? { ...one, ref: null } : one)), was, id)],
  ["a shot with no words stays", (blocks, was, id) => scenesOf(blocks, was, id).map((scene) => ({ ...scene, shots: scene.shots.filter(({ what, line }) => what || line) }))],
  ["every scene and shot is told apart", (blocks, was, id) => scenesOf(blocks, was, id).map((scene) => ({ ...scene, shots: scene.shots.map((shot) => ({ ...shot, id: "same" })) }))],
]
for (const [rule, fault] of faults) test(`the search notices when it breaks: ${rule}`, () => assert(search(fault).problems.has(rule)))

test("the pages already written come back whole, and moving a scene moves its shots", () => {
  assert.deepEqual(scenesOf(blocksOf(before), before, fresh), before)
  const [one, two] = [blocksOf(before.slice(0, 1)), blocksOf(before.slice(1))]
  assert.deepEqual(scenesOf([...two, ...one], before, fresh), [before[1], before[0]])
})

test("splitting a described line leaves the words with who said them", () => {
  const [head, what, , line] = blocksOf(before)
  const scenes = scenesOf([head!, what!, { kind: "text", text: "bo", who: null, ref: "a" }, { kind: "text", text: "th", who: null, ref: "x" }, line!], before.slice(0, 1), fresh)
  assert.deepEqual(scenes[0]!.shots.filter(({ id }) => id !== "h").map(({ what, line }) => [what, line?.text ?? null]), [["bo", null], ["th", "hi"]])
})

test("every small story becomes episodes, and back", () => {
  const story: Story = { lines: ["One."], parts: [{ id: "e1", name: "Slack water", what: "Home", happens: ["Bus", "Dark"] }, { id: "e2", name: "Log", what: "", happens: [] }] }
  assert.deepEqual(storyOf(storyBlocks(story), story, fresh), story)
  const pool: readonly Block[] = [...storyBlocks(story), { kind: "text", text: "new", who: null, ref: "x" }, { kind: "head", text: "New", who: null, ref: "y" }, { kind: "text", text: "", who: null, ref: null }]
  let pages = 0
  const grow = (page: readonly Block[]) => {
    pages += 1
    const after = storyOf(page, story, fresh)
    assert.deepEqual(plain(storyBlocks(after)), plain(page))
    assert.deepEqual(storyOf(storyBlocks(after), after, fresh), after)
    assert.equal(new Set(after.parts.map(({ id }) => id)).size, after.parts.length)
    if (page.length < 4) for (const block of pool) if (!block.ref || !page.includes(block)) grow([...page, block])
  }
  grow([])
  assert(pages > 1500, `${pages} pages`)
})

function kept(find: typeof asksOn): string | null {
  const ask = (ref: string): Block => ({ kind: "ask", text: `ask ${ref}`, who: null, ref })
  const pages: (readonly Block[])[] = []
  const grow = (page: readonly Block[]) => {
    if (page.length > 1) pages.push(page)
    if (page.length < 4) for (const block of [...pool, ask("q1"), ask("q2")]) if (!block.ref || !page.includes(block)) if (!(block.kind === "ask" && page.some(({ ref }) => ref === block.ref))) grow([...page, block])
  }
  grow([pool[0]!])
  for (const page of pages) {
    const scenes = scenesOf(saidOn(page), before, fresh)
    const shown = blocksOf(scenes)
    const again = withAsks(shown, find(page, shown))
    if (JSON.stringify(plain(again)) !== JSON.stringify(plain(page))) return "a question stays where it was asked"
    if (JSON.stringify(saidOn(again)) !== JSON.stringify(shown)) return "a question is no part of the script"
    const moved = blocksOf([...scenes].reverse())
    if (withAsks(moved, find(page, shown)).filter(({ kind }) => kind === "ask").length !== page.filter(({ kind }) => kind === "ask").length) return "a question moves with its scene"
  }
  return null
}

test("a question stays where it was asked, and is no part of the script", () => assert.equal(kept(asksOn), null))
test("the search notices a question that wanders", () => assert.equal(kept((page, shown) => asksOn(page, shown).map((one) => ({ ...one, after: shown[0]!.ref }))), "a question stays where it was asked"))
