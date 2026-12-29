import { useMemo, useRef, useState } from "react"
import type { ChatMessage } from "../../src/index.ts"
import { step as live } from "../../src/studio/model/shot-life.ts"
import { portrait } from "../stage/engine.ts"
import { answer, dress, type Choice, type Reply } from "./agent.ts"
import { editScene, editShot, episodesOf, newId, worldOf, type Cue, type Shot, type Show } from "./show.ts"
import type { useShow } from "./store.ts"

type Kept = { before: Pick<Shot, "id" | "picture" | "length" | "line">[]; choices?: Reply["choices"] }
type Talk = { messages: readonly ChatMessage[]; thinking: boolean }
type Hear = (cue: Cue | null, version: number) => void

const nothing: Talk = { messages: [], thinking: false }
const opening: Record<string, readonly ChatMessage[]> = {
  e3s1: [{ id: "o1", by: "you", text: "@idris should not sit down in this one" }, { id: "o2", by: "agent", text: "He stands at the window with his arms crossed, and @mara stays at the table. That puts the empty chair between them." }],
  e3s2: [{ id: "o3", by: "you", text: "Keep @june small next to @bram" }, { id: "o4", by: "agent", text: "Done in all four shots. 2B is close on her, so I lowered the camera a little instead." }],
  e3s3: [{ id: "o5", by: "agent", text: "Three shots drafted. @idris only turns round in 3C." }],
  e3s4: [{ id: "o6", by: "agent", text: "Three shots drafted. The light moves behind @mara in 4C, before she sees it." }],
}

const sceneIn = (show: Show, id: string) => episodesOf(show).flatMap(({ scenes }) => scenes).find((one) => one.id === id)
const differs = (a: Shot, b: Shot) => a.picture !== b.picture || a.length !== b.length || a.line !== b.line

export function useTalks(store: ReturnType<typeof useShow>) {
  const [talks, setTalks] = useState<Readonly<Record<string, Talk>>>(() => Object.fromEntries(Object.entries(opening).map(([id, messages]) => [id, { messages, thinking: false }])))
  const kept = useRef(new Map<string, Kept>())
  const now = useRef(store)
  now.current = store
  const heard = useRef<Hear | null>(null)

  return useMemo(() => {
    const set = (scene: string, edit: (talk: Talk) => Talk) => setTalks((all) => ({ ...all, [scene]: edit(all[scene] ?? nothing) }))
    const settled = (messages: readonly ChatMessage[]) => messages.map((one) => (one.undo === "ready" ? { ...one, undo: undefined } : one))
    const apply = (name: string, scene: string, message: string, edit: (show: Show) => Show) => {
      const { show, change } = now.current
      const before = sceneIn(show, scene)?.shots ?? []
      const after = sceneIn(edit(show), scene)?.shots ?? []
      kept.current.set(message, { ...kept.current.get(message), before: before.filter((one) => after.some((next) => next.id === one.id && differs(one, next))).map(({ id, picture, length, line }) => ({ id, picture, length, line })) })
      change(name, edit)
    }
    const picture = (choice: Choice, show: Show) => choice.who && choice.wear && <img src={portrait(choice.who, worldOf(show), choice.wear, [360, 360], { distance: 2.5, zoom: 58 })} alt="" />
    const cueOf = (scene: string, id: string | undefined) => sceneIn(now.current.show, scene)?.effects.find((one) => one.id === id)

    const say = (scene: string, shot: string, text: string) => {
      set(scene, (talk) => ({ messages: [...settled(talk.messages), { id: newId("said"), by: "you", text }], thinking: true }))
      setTimeout(() => {
        const { show } = now.current
        const place = sceneIn(show, scene)
        const one = place?.shots.find(({ id }) => id === shot) ?? place?.shots[0]
        const id = newId("reply")
        if (!place || !one) return set(scene, (talk) => ({ ...talk, thinking: false }))
        const reply = answer(text, show, place, one)
        if (reply.edit) apply("agent’s change", scene, id, reply.edit)
        if (reply.choices) kept.current.set(id, { before: [], choices: reply.choices })
        const cue = cueOf(scene, reply.choices?.cue)
        set(scene, (talk) => ({
          thinking: false,
          messages: [...talk.messages, { id, by: "agent", text: reply.text, undo: reply.edit ? "ready" : undefined, options: reply.choices?.list.map((choice) => ({ id: choice.id, name: choice.name, picture: picture(choice, show), onHear: cue && choice.version ? () => heard.current?.(cue, choice.version!) : undefined })) }],
        }))
      }, 550)
    }
    const pick = (scene: string, _shot: string, message: string, option: string) => {
      const choices = kept.current.get(message)?.choices
      const choice = choices?.list.find(({ id }) => id === option)
      if (!choices || !choice) return
      if (choices.kind === "outfit") apply("outfit", scene, message, (show) => dress(show, sceneIn(show, scene)!.shots.map(({ id }) => id), choice.who!, choice.wear!))
      if (choices.kind === "sound") {
        heard.current?.(null, 0)
        now.current.change("sound", (show) => editScene(show, scene, (one) => ({ ...one, effects: one.effects.map((cue) => (cue.id === choices.cue ? { ...cue, version: choice.version! } : cue)) })))
      }
      set(scene, (talk) => ({ ...talk, messages: talk.messages.map((one) => (one.id === message ? { ...one, picked: option, undo: undefined } : one)) }))
    }
    const undo = (scene: string, message: string) => {
      const before = kept.current.get(message)?.before
      if (!before) return
      now.current.change("agent’s change back", (show) => before.reduce((next, { id, ...was }) => editShot(next, id, (one) => ({ ...one, ...was, life: live(one.life, { type: "changed" }) })), show))
      set(scene, (talk) => ({ ...talk, messages: talk.messages.map((one) => (one.id === message ? { ...one, undo: "undone" } : one)) }))
    }
    const onHear = (hear: Hear) => {
      heard.current = hear
      return () => void (heard.current = null)
    }
    return { of: (scene: string) => talks[scene] ?? nothing, say, pick, undo, onHear }
  }, [talks])
}

export type Talks = ReturnType<typeof useTalks>
