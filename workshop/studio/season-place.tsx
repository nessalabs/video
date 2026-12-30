import { FileText, Plus, Trash2 } from "lucide-react"
import { useContext, useLayoutEffect, useMemo, useRef, type KeyboardEvent } from "react"
import { Button, IconButton, LineList, walkLines, Writing } from "../../src/index.ts"
import { sceneStage } from "../../src/studio/model/shot-life.ts"
import { AssetRows } from "./asset-places.tsx"
import { CharacterRows } from "./character-places.tsx"
import { draftScenes } from "./drafting.ts"
import { says } from "./finish.tsx"
import { Around } from "./people.tsx"
import { editEpisode, worldOf, type Episode, type Season } from "./show.ts"
import { Still } from "./stage-view.tsx"
import type { useShow } from "./store.ts"
import { blankEpisode } from "./writing.ts"

const stateOf = (episode: Episode) => (episode.scenes.length ? says[sceneStage(episode.scenes.flatMap(({ shots }) => shots.map(({ life }) => life)))] : "Outline")
const oneLine = (text: string) => text.replace(/\n/g, " ")

function onward(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  const all = [...event.currentTarget.closest(".st-page")!.querySelectorAll<HTMLTextAreaElement>(".cr-writing")]
  const next = all[all.indexOf(event.currentTarget) + 1]
  next?.focus()
  next?.setSelectionRange(next.value.length, next.value.length)
}

export function SeasonPlace({ store, season, section }: { store: ReturnType<typeof useShow>; season: Season; section: string }) {
  const { show, settle } = store
  const { go } = useContext(Around)
  const page = useRef<HTMLElement>(null)
  const added = useRef<string | null>(null)
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const edit = (name: string, change: (now: Season) => Season, together?: string) => store.change(name, (all) => ({ ...all, seasons: all.seasons.map((one) => (one.id === season.id ? change(one) : one)) }), together)
  const set = (name: string, change: (now: Season) => Season) => edit(name, change, `${season.id}:${name}`)
  const inEpisode = (id: string, name: string, change: (now: Episode) => Episode, together: string | null = `${id}:${name}`) => store.change(name, (all) => editEpisode(all, id, change), together ?? undefined)
  const outlined = useMemo(() => new Map(season.episodes.filter(({ scenes, happens }) => !scenes.length && happens[0]).map(({ id, happens }) => [id, draftScenes(show, happens[0]!)[0]!.shots[0]!])), [season.episodes.map(({ id, happens, scenes }) => `${id}${happens[0]}${scenes.length}`).join()])
  const add = () => {
    const episode = blankEpisode(season.episodes.length + 1)
    added.current = episode.id
    edit("new episode", (now) => ({ ...now, episodes: [...now.episodes, episode] }))
    return episode.id
  }
  useLayoutEffect(() => {
    const field = added.current && page.current?.querySelector<HTMLTextAreaElement>(`[data-field="title:${CSS.escape(added.current)}"]`)
    added.current = null
    if (!field) return
    field.focus()
    field.select()
    field.scrollIntoView({ block: "center" })
  }, [season.episodes.length])
  return (
    <article className="st-page" data-writes={section === "story" || undefined} ref={page} onKeyDown={walkLines}>
      <header className="st-title">
        <h1 className="title"><Writing className="title" label="Name of the season" value={season.name} onChange={(event) => set("season name", (now) => ({ ...now, name: oneLine(event.target.value) }))} onKeyDown={onward} onBlur={settle} /></h1>
        <Writing label="Theme of the season" value={season.theme} placeholder="What it is about" onChange={(event) => set("theme", (now) => ({ ...now, theme: event.target.value }))} onKeyDown={onward} onBlur={settle} />
      </header>
      {section === "story" ? (
        <>
          <section>
            <h2 className="heading">Story</h2>
            <LineList label="Story" lines={season.story ? season.story.split("\n") : []} add="Add a paragraph" placeholder="How it begins" onChange={(lines, typing) => edit("story", (now) => ({ ...now, story: lines.join("\n") }), typing ? `${season.id}:story` : undefined)} onDone={settle} />
          </section>
          {season.episodes.map((one, i) => (
            <section key={one.id} className="st-outline">
              <h2 className="heading">
                <span>{i + 1}</span>
                <Writing className="heading" label={`Title of episode ${i + 1}`} data-field={`title:${one.id}`} value={one.title} placeholder="Title" onChange={(event) => inEpisode(one.id, "title", (now) => ({ ...now, title: oneLine(event.target.value) }))} onKeyDown={onward} onBlur={settle} />
                <span className="st-quiet body st-scene-says">{stateOf(one)}</span>
                <span className="st-acts">
                  <IconButton name={`Open the script of episode ${i + 1}`} onClick={() => go("script", { episode: one.id })}><FileText aria-hidden /></IconButton>
                  <IconButton name={`Delete episode ${i + 1}`} disabled={season.episodes.length < 2} onClick={() => edit("delete episode", (now) => ({ ...now, episodes: now.episodes.filter(({ id }) => id !== one.id) }))}><Trash2 aria-hidden /></IconButton>
                </span>
              </h2>
              <Writing label={`Goal of episode ${i + 1}`} value={one.goal} placeholder="What has changed by the end" onChange={(event) => inEpisode(one.id, "goal", (now) => ({ ...now, goal: event.target.value }))} onKeyDown={onward} onBlur={settle} />
              <LineList label={`What happens in episode ${i + 1}`} numbered lines={one.happens} add="Add what happens" placeholder="The first thing that happens" onChange={(happens, typing) => inEpisode(one.id, "what happens", (now) => ({ ...now, happens }), typing ? `${one.id}:happens` : null)} onDone={settle} />
            </section>
          ))}
          <Button icon={<Plus aria-hidden />} onClick={add}>New episode</Button>
        </>
      ) : section === "characters" ? (
        <CharacterRows show={show} episodes={season.episodes} />
      ) : section === "assets" ? (
        <AssetRows show={show} episodes={season.episodes} />
      ) : (
        <>
          <div className="st-episodes">
            {season.episodes.map((episode, i) => {
              const shot = episode.scenes[Math.min(1, episode.scenes.length - 1)]?.shots[0] ?? outlined.get(episode.id)
              return (
                <button key={episode.id} type="button" className="st-episode" onClick={(event) => go(episode.scenes.length ? "edit" : "script", { episode: episode.id, inNewTab: event.metaKey || event.ctrlKey })}>
                  {shot ? <Still shot={shot} world={world} name="" /> : <span className="st-still" />}
                  <span className="st-episode-name"><b>{i + 1}  {episode.title}</b><span className="st-quiet">{stateOf(episode)}</span></span>
                  <span className="st-episode-theme">{episode.theme}</span>
                </button>
              )
            })}
          </div>
          <Button look="bare" icon={<Plus aria-hidden />} onClick={() => go("script", { episode: add() })}>New episode</Button>
        </>
      )}
    </article>
  )
}
