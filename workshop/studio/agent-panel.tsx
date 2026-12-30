import { X } from "lucide-react"
import { useContext, useState } from "react"
import { Button, Chat, IconButton, Tabs, type ChatMessage } from "../../src/index.ts"
import { stageOf } from "../../src/studio/model/shot-life.ts"
import { draftScenes } from "./drafting.ts"
import { Around, listed, lowered, personIn, type Go } from "./people.tsx"
import { editEpisode, episodesOf, firstName, newId, placed, scenesWith, type Did, type Episode, type Show } from "./show.ts"
import type { useShow } from "./store.ts"

type Way = { name: string; open: (go: Go) => void }
type Answer = { text: string; ways?: Way[]; edit?: (show: Show) => Show; did?: Did }

function reply(text: string, show: Show, episode: Episode | undefined): Answer {
  const lower = text.toLowerCase()
  const what = text.replace(/^.*?\b(?:where|about|of|with)\b\s*/i, "") || text
  if (/\bnew (episode)\b/.test(lower) || /\b(add|write|plan|make) an? .*episode\b/.test(lower)) {
    const id = newId("episode")
    const title = what.split(/\s+/).slice(0, 3).join(" ").replace(/[.,!?@]/g, "").replace(/^./, (letter) => letter.toUpperCase())
    const scenes = draftScenes(show, what.replace(/^./, (letter) => letter.toUpperCase()))
    const season = show.seasons.find(({ episodes }) => episodes.some((one) => one.id === episode?.id)) ?? show.seasons[0]!
    return { text: `“${title}” is at the end of ${season.name}, with a first draft of ${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}.`, ways: [{ name: "Open the script", open: (go) => go("script", { episode: id }) }, { name: "Watch the draft", open: (go) => go("edit", { episode: id }) }], did: { id: newId("did"), text: `Drafted “${title}”`, when: "Now", go: { episode: id } }, edit: (all) => ({ ...all, seasons: all.seasons.map((one) => (one.id === season.id ? { ...one, episodes: [...one.episodes, { id, title, theme: "", goal: what, happens: [what], tension: scenes.map(() => 0.5), scenes, music: [] }] } : one)) }) }
  }
  if (/\bscene\b/.test(lower) && /\b(add|draft|write|make|new)\b/.test(lower) && episode) {
    const scenes = draftScenes(show, what.replace(/^./, (letter) => letter.toUpperCase()))
    const scene = scenes[0]!
    const number = episode.scenes.length + 1
    return { text: `Scene ${number} is drafted, with ${scene.shots.length} shots.`, ways: [{ name: `Open scene ${number}`, open: (go) => go("edit", { episode: episode.id, scene: scene.id }) }], did: { id: newId("did"), text: `Drafted scene ${number}, ${scene.name}`, when: "Now", go: { episode: episode.id, scene: scene.id } }, edit: (all) => editEpisode(all, episode.id, (one) => ({ ...one, scenes: [...one.scenes, ...scenes], tension: [...one.tension, ...scenes.map(() => 0.5)] })) }
  }
  if (/\b(character|prop|asset|place|sound)\b/.test(lower) && /\b(new|add|make|create)\b/.test(lower)) return { text: "Describe it and I’ll draw it beside the chat.", ways: [{ name: "Create", open: (go) => go("create") }] }
  if (/\b(left|missing|next|wrong|weak|fix|justice|attention|status)\b/.test(lower)) {
    const thin = show.characters.filter(({ storylineFix }) => storylineFix)
    const waiting = episodesOf(show).flatMap((one) => placed(one.scenes).filter(({ shot }) => ["draft", "old", "failed"].includes(stageOf(shot.life))).map((at) => ({ ...at, episode: one })))
    return { text: `${waiting.length} ${waiting.length === 1 ? "shot is" : "shots are"} not okay yet. ${thin.map((one) => `@${firstName(one).toLowerCase()}: ${one.storyline.toLowerCase()}.`).join(" ")}`, ways: [...waiting.slice(0, 1).map((one): Way => ({ name: `Open ${one.label}`, open: (go) => go("edit", { episode: one.episode.id, scene: one.scene.id, shot: one.shot.id }) })), ...thin.slice(0, 2).map((one): Way => ({ name: firstName(one), open: (go) => go("character", { open: one.id, section: "story" }) }))] }
  }
  const who = show.characters.find((one) => lower.includes(firstName(one).toLowerCase()))
  if (who) {
    const scenes = scenesWith(show, who.id)
    return { text: `@${firstName(who).toLowerCase()} is in ${scenes.length} ${scenes.length === 1 ? "scene" : "scenes"}${who.wants ? `, and wants ${lowered(who.wants)}` : "."}`, ways: [{ name: "Their scenes", open: (go) => go("character", { open: who.id, section: "scenes" }) }, { name: "Consistency", open: (go) => go("character", { open: who.id, section: "consistency" }) }] }
  }
  return { text: "In this sample I can draft a scene or an episode, look someone up, or tell you what is left. Try “add a scene where @june climbs the lighthouse at night”." }
}

export function AgentPanel({ store, episode, onClose }: { store: ReturnType<typeof useShow>; episode: Episode | undefined; onClose: () => void }) {
  const { show, change } = store
  const { go } = useContext(Around)
  const [side, setSide] = useState("chat")
  const [messages, setMessages] = useState<readonly ChatMessage[]>([])
  const [thinking, setThinking] = useState(false)
  const say = (text: string) => {
    setMessages((all) => [...all, { id: newId("said"), by: "you", text }])
    setThinking(true)
    setTimeout(() => {
      const next = reply(text, show, episode)
      if (next.edit) change("agent’s draft", (all) => ({ ...next.edit!(all), did: next.did ? [next.did, ...all.did] : all.did }))
      setMessages((all) => [...all, { id: newId("reply"), by: "agent", text: next.text, extra: next.ways && <span className="st-ways">{next.ways.map((way) => <Button key={way.name} onClick={() => way.open(go)}>{way.name}</Button>)}</span> }])
      setThinking(false)
    }, 600)
  }
  const open = ({ go: to }: Did) => {
    if (to.character) return go("character", { open: to.character, section: "story" })
    if (to.asset) return go("asset", { open: to.asset, section: "versions" })
    const scene = episodesOf(show).flatMap(({ scenes }) => scenes).find(({ id }) => id === to.scene)
    go(to.scene ? "edit" : "script", { episode: to.episode, scene: scene?.id, shot: to.shot && scene?.shots[Number(to.shot)]?.id })
  }
  return (
    <aside className="st-agent" aria-label="Agent">
      <IconButton className="st-agent-close" name="Close" keys="⌘L" onClick={onClose}><X aria-hidden /></IconButton>
      <Tabs
        label="Agent"
        value={side}
        onChange={setSide}
        tabs={[
          { value: "chat", name: "Agent", panel: <Chat label="Message the agent" messages={messages} people={listed(show)} person={personIn} thinking={thinking} placeholder={`Anything about ${show.name}`} onSend={say} /> },
          { value: "done", name: "Done", panel: <ul className="st-did">{show.did.map((one) => <li key={one.id}><button type="button" onClick={() => open(one)}><span>{one.text}</span><span className="st-quiet small">{one.when}</span></button></li>)}</ul> },
        ]}
      />
    </aside>
  )
}
