import type { Block } from "../../src/studio/model/page.ts"
import type { Option } from "../../src/studio/model/ask.ts"
import { firstName, type Show } from "./show.ts"

type Idea = (a: string, b: string) => readonly (string | { a: string } | { b: string })[]

const beats: readonly Idea[] = [
  (a, b) => [`${b} already knows. ${a} sees it before a word is said.`],
  (a) => ["The phone rings, and nobody moves.", { a: "Leave it." }],
  (a, b) => [`${a} finds something of ${b}’s where it should not be.`],
  (a, b) => [`${a} lies to protect ${b}, and ${b} lets it stand.`],
  (a, b) => ["The power goes. They finish the argument in the dark.", { b: "You can stop pretending now." }],
  (a, b) => [`${b} walks out. ${a} counts to ten, then follows.`],
  (a, b) => [`${b} tells the truth, to the wrong person.`],
  (a) => ["Someone else has been standing in the doorway the whole time."],
  (a, b) => [`${a} says sorry first. It makes everything worse.`, { b: "For which part?" }],
]
const lines = ["You knew before I did.", "That is not what happened.", "Ask me tomorrow.", "Then who was it?", "Say it again, slower.", "I’m not the one who left.", "It was never about that.", "You were there. I wasn’t.", "Don’t make me say it."]
const titles = ["What the night kept", "Nobody asked", "The second story", "Half of it", "Before anyone woke", "The long way home", "Out of season", "A smaller lie", "Whoever is left"]
const places = ["The back stairs, with the light off.", "A parked car, rain on the roof.", "The kitchen, long after everyone has eaten.", "An empty waiting room.", "The roof, just before sunrise.", "A shop that is closing.", "The end of the pier, in fog.", "A corridor with one door open.", "The school hall, chairs stacked."]
const endings: readonly Idea[] = [
  (a) => [`${a} gets what was asked for, and puts it back.`],
  (a, b) => [`${b} stays. Nobody asks why.`],
  (a) => ["The same room as the start, with one chair missing."],
  (a, b) => [`${a} finally tells ${b}, and ${b} already knew.`],
  (a) => [`${a} leaves the door open.`],
  (a, b) => [`They all agree on a story. ${b} is the only one not smiling.`],
]

const has = (text: string, words: string) => new RegExp(`\\b(${words})\\b`).test(text)
const three = <One,>(all: readonly One[], turn: number) => [0, 1, 2].map((i) => all[((turn - 1) * 3 + i) % all.length]!)

export function ideas(show: Show, page: readonly Block[], at: number, question: string, turn: number, script: boolean): readonly Option[] {
  const asked = question.toLowerCase()
  const text = (words: string): Option => [{ kind: "text", text: words, who: null, ref: null }]
  const mentions = (words: string) => show.characters.filter((one) => has(words.toLowerCase(), firstName(one).toLowerCase())).map(({ id }) => id)
  const top = page.slice(0, at + 1).map(({ kind }) => kind).lastIndexOf("head")
  const near = page.slice(Math.max(0, top), at).reverse().flatMap(({ who, text }) => [...(who ? [who] : []), ...mentions(text)])
  const cast = [...new Set([...mentions(question), ...near, ...show.characters.map(({ id }) => id)])]
  const [a, b] = [cast[0], cast[1] ?? cast[0]]
  const name = (id: string | undefined) => (id ? firstName(show.characters.find((one) => one.id === id)!) : "Someone")
  const said = (who: string | undefined, words: string): Block => (script && who ? { kind: "said", text: words, who, ref: null } : { kind: "text", text: `${name(who)} says: ${words}`, who: null, ref: null })
  if (has(asked, "say|says|said|line|lines|answer|answers|reply")) return three(lines, turn).map((one) => [said(a, one)])
  if (has(asked, "title|titles|name|called")) return three(titles, turn).map(text)
  if (has(asked, "where|place|places|location")) return three(places, turn).map(text)
  return three(has(asked, "end|ends|ending|finish|last") ? endings : beats, turn).map((idea) => idea(name(a), name(b)).flatMap((one) => (typeof one === "string" ? text(one) : "a" in one ? [said(a, one.a)] : [said(b, one.b)])))
}
