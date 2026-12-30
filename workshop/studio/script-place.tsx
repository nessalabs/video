import { Plus, X } from "lucide-react"
import { useContext, useEffect, useRef, useState } from "react"
import { Button, FloatingBox, IconButton, LineList, Menu, MentionBox, Pacing, Writing, type PageHandle } from "../../src/index.ts"
import { looksLikeScript } from "../../src/studio/model/script.ts"
import { draftScenes } from "./drafting.ts"
import { Around, Face, listed, Person } from "./people.tsx"
import { characterOf, editEpisode, firstName, inEpisode, label, lengthOf, newId, second, type Episode } from "./show.ts"
import type { useShow } from "./store.ts"
import { WriteDesk } from "./write-desk.tsx"
import { blankScene, drawn, meet, putScenes, scriptBlocks, writeScript } from "./writing.ts"

const time = (frames: number) => `${Math.floor(frames / second / 60)}:${`${Math.round(frames / second) % 60}`.padStart(2, "0")}`

export function ScriptPlace({ store, episode, active, asked, onAsked }: { store: ReturnType<typeof useShow>; episode: Episode; active: boolean; asked: string | null; onAsked: () => void }) {
  const { show, change, settle } = store
  const { go } = useContext(Around)
  const [only, setOnly] = useState("everyone")
  const [draft, setDraft] = useState("")
  const page = useRef<PageHandle>(null)
  const fresh = useRef(new Set<string>())
  const blocks = scriptBlocks(show, episode)
  const cast = inEpisode(episode)
  const wanted = cast.includes(only) ? only : null
  const together = `${episode.id}:script`
  const set = (name: string, edit: (now: Episode) => Episode) => change(name, (all) => editEpisode(all, episode.id, edit), `${episode.id}:${name}`)
  const latest = useRef(episode)
  latest.current = episode

  const settled = () => {
    const mine = new Set(fresh.current)
    if (mine.size) change("script", (all) => drawn(all, episode.id, mine), together)
    settle()
  }
  const write = (next: typeof blocks) => {
    const known = new Set(latest.current.scenes.map(({ id }) => id))
    change("script", (all) => {
      const after = writeScript(all, episode.id, next)
      const now = after.seasons.flatMap(({ episodes }) => episodes).find(({ id }) => id === episode.id)!
      for (const { id } of now.scenes) if (!known.has(id)) fresh.current.add(id)
      return after
    }, together)
  }
  const introduce = (name: string) => {
    const id = newId("character")
    change("script", (all) => meet(all, name, id).show, together)
    return id
  }
  const newScene = (after: string | null) => {
    const scene = { ...blankScene(episode, after), name: "" }
    fresh.current.add(scene.id)
    change("new scene", (all) => putScenes(all, episode.id, after, [scene]))
    next.current = scene.id
  }
  const next = useRef<string | null>(null)
  useEffect(() => {
    const to = asked ?? next.current
    if (!to) return
    next.current = null
    page.current?.reveal(to, true)
    if (asked) onAsked()
  }, [asked, episode.scenes])

  const send = (text: string) => {
    setDraft("")
    if (looksLikeScript(text)) return page.current?.put(text, true)
    const scenes = draftScenes(show, text)
    change("draft", (all) => putScenes(all, episode.id, null, scenes))
    next.current = scenes[scenes.length - 1]?.id ?? null
  }
  const where = new Map(episode.scenes.flatMap((scene, i) => scene.shots.flatMap((shot, k) => [shot.id, `${shot.id}/line`].map((ref) => [ref, { scene: scene.id, shot: shot.id, name: label(i, k) }] as const))))
  const planned = episode.happens.filter(Boolean)
  return (
    <WriteDesk
      store={store}
      active={active}
      name={episode.title}
      hold={page}
      length={episode.scenes.length ? time(lengthOf(episode.scenes.flatMap(({ shots }) => shots))) : undefined}
      cuts={{ texts: episode.cuts ?? [], onTexts: (name, edit) => change(name, (all) => editEpisode(all, episode.id, (now) => ({ ...now, cuts: edit(now.cuts ?? []) }))) }}
      header={<h1 className="title"><Writing className="title" label="Title" value={episode.title} placeholder="Title" onChange={(event) => set("title", (now) => ({ ...now, title: event.target.value.replace(/\n/g, " ") }))} onBlur={settle} /></h1>}
      corner={wanted && <Button look="bare" aria-label="Show everyone" icon={<X aria-hidden />} onClick={() => setOnly("everyone")}>{`${firstName(characterOf(show, wanted)!)}’s lines`}</Button>}
      page={{
        label: "Script",
        blocks,
        headFirst: true,
        headName: "Scene",
        hints: { head: "Where it is", lead: "What happens. Type a name and a colon for a line.", text: "What we see, or a name and a colon", said: "What they say" },
        onChange: write,
        onSettle: settled,
        onMeet: introduce,
        only: wanted,
        number: (i) => (episode.scenes[i] ? <IconButton name={`Open scene ${i + 1}`} onClick={() => go("edit", { episode: episode.id, scene: episode.scenes[i]!.id })}>{i + 1}</IconButton> : i + 1),
        mark: (ref) => {
          const shot = where.get(ref)
          return shot && <IconButton name={`Open ${shot.name}`} onClick={() => go("edit", { episode: episode.id, scene: shot.scene, shot: shot.shot })}>{shot.name}</IconButton>
        },
        sayer: (who, give) => (
          <>
            <Menu
              items={[
                wanted === who ? { name: "Show everyone", onSelect: () => setOnly("everyone") } : { name: `Only ${firstName(characterOf(show, who)!)}’s lines`, onSelect: () => setOnly(who) },
                "divider",
                ...[...cast, ...show.characters.map(({ id }) => id).filter((id) => !cast.includes(id))].filter((id) => id !== who).map((id) => ({ name: characterOf(show, id)!.name, icon: <Face id={id} size="small" />, onSelect: () => give(id) })),
              ]}
            >
              <button type="button" className="st-says" aria-label={`Said by ${characterOf(show, who)?.name}`}><Face id={who} /></button>
            </Menu>
            <Person id={who} />
          </>
        ),
      }}
      plan={
        <div className="st-plan">
          <h3 className="label">About</h3>
          <Writing label="Theme" value={episode.theme} placeholder="What it is about" onChange={(event) => set("theme", (now) => ({ ...now, theme: event.target.value }))} onBlur={settle} />
          <h3 className="label">Goal</h3>
          <Writing label="Goal" value={episode.goal} placeholder="What has changed by the end" onChange={(event) => set("goal", (now) => ({ ...now, goal: event.target.value }))} onBlur={settle} />
          <h3 className="label">What happens</h3>
          <LineList label="What happens" lines={episode.happens} add="Add what happens" placeholder="The first thing that happens" onChange={(happens, typing) => change("what happens", (all) => editEpisode(all, episode.id, (now) => ({ ...now, happens })), typing ? `${episode.id}:happens` : undefined)} onDone={settle} />
          {episode.scenes.length > 0 && (
            <>
              <h3 className="label">Pacing</h3>
              <Pacing scenes={episode.scenes.map((scene, i) => ({ id: scene.id, name: `${i + 1}`, length: lengthOf(scene.shots), tension: episode.tension[i] ?? 0.5, value: "" }))} onPick={(id) => page.current?.reveal(id)} />
            </>
          )}
        </div>
      }
      foot={(openFile) => (
        <>
          <Button look="bare" icon={<Plus aria-hidden />} onClick={() => newScene(null)}>New scene</Button>
          {!episode.scenes.length && <Button look="bare" onClick={openFile}>Open a script</Button>}
          {!episode.scenes.length && planned.length > 0 && <Button look="bare" onClick={() => send(planned.map((one) => (/[.!?]$/.test(one) ? one : `${one}.`)).join(" "))}>Draft it from the plan</Button>}
        </>
      )}
      floating={
        <FloatingBox name="What happens next" needed={!!draft} waits={episode.scenes.length > 0}>
          <MentionBox label="What happens next" value={draft} onChange={setDraft} onSend={send} people={listed(show)} placeholder="Say what happens. One sentence is one scene." />
        </FloatingBox>
      }
    />
  )
}
