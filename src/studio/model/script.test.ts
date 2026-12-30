import assert from "node:assert/strict"
import { test } from "node:test"
import { looksLikeScript, readScript, type ScriptScene } from "./script.ts"

const written = (scenes: readonly ScriptScene[]) =>
  scenes.map(({ name, what, shots }, i) => [`${i + 1} ${name}`, what, ...shots.flatMap((shot, k) => [`${i + 1}${String.fromCharCode(65 + k)} ${shot.what}`, ...(shot.line ? [`${shot.line.who}: ${shot.line.text}`] : [])])].filter(Boolean).join("\n")).join("\n\n")

test("numbered scenes with labelled shots and lines", () => {
  assert.deepEqual(readScript("1 Boathouse kitchen\nMara is alone.\n1A Mara at the table\nMara: You wrote it down.\n1B Idris\n\n2 The pier\nRain."), [
    { name: "Boathouse kitchen", what: "Mara is alone.", shots: [{ what: "Mara at the table", line: { who: "Mara", text: "You wrote it down." } }, { what: "Idris", line: null }] },
    { name: "The pier", what: "Rain.", shots: [] },
  ])
})

test("a screenplay", () => {
  assert.deepEqual(readScript("FADE IN:\n\nINT. BOATHOUSE KITCHEN - NIGHT\n\nMara sits with the logbook.\nThe kettle ticks.\n\nIdris comes in.\n\nMARA (CONT'D)\n(quietly)\nYou wrote it down.\nYou always do.\n\nIDRIS\nNot this one.\n\nCUT TO:\n\nEXT. PIER - DAY\n\nNobody."), [
    { name: "Boathouse kitchen", what: "Night.", shots: [{ what: "Mara sits with the logbook. The kettle ticks.", line: null }, { what: "Idris comes in.", line: { who: "Mara", text: "You wrote it down. You always do." } }, { what: "Idris, close", line: { who: "Idris", text: "Not this one." } }] },
    { name: "Pier", what: "Day.", shots: [{ what: "Nobody.", line: null }] },
  ])
})

test("a number counts as a scene only where one is due", () => {
  assert.deepEqual(readScript("1 The pier\nThey wait.\n\n3 men walk in.\n\n2 The boat").map(({ name, shots }) => [name, shots.length]), [["The pier", 1], ["The boat", 0]])
  assert.deepEqual(readScript("Scene 4: The end\n5. After").map(({ name }) => name), ["The end", "After"])
  assert.deepEqual(readScript("Scene 1\nWaves.").map(({ name, what }) => [name, what]), [["Scene 1", "Waves."]])
})

test("words before any scene start one, and nothing makes nothing", () => {
  assert.deepEqual(readScript("Mara: Hello."), [{ name: "Scene 1", what: "", shots: [{ what: "Mara, close", line: { who: "Mara", text: "Hello." } }] }])
  assert.deepEqual(readScript(" \n\n"), [])
})

test("every small script comes back the same after writing it out", () => {
  const shots = [[], [{ what: "The door", line: null }], [{ what: "Mara", line: { who: "Mara", text: "No." } }, { what: "The sea", line: null }]]
  const some: ScriptScene[] = ["The pier", "Radio room"].flatMap((name) => ["", "Dusk. Nobody speaks."].flatMap((what) => shots.map((shots) => ({ name, what, shots }))))
  for (const a of some) for (const b of some) assert.deepEqual(readScript(written([a, b])), [a, b])
})

test("a sentence is not taken for a script", () => {
  for (const text of ["The train stops at a pier. Nobody gets off.", "Mara walks in", "Two men wait: nobody comes."]) assert.equal(looksLikeScript(text), false, text)
  for (const text of ["1. The pier", "INT. KITCHEN - DAY", "Mara: Hello.", "# The pier\nRain."]) assert.equal(looksLikeScript(text), true, text)
})
