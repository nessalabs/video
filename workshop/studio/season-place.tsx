import { Plus } from "lucide-react"
import { useContext, useMemo } from "react"
import { Button } from "../../src/index.ts"
import { draftScenes } from "./drafting.ts"
import { sceneStage } from "../../src/studio/model/shot-life.ts"
import { AssetRows } from "./asset-places.tsx"
import { CharacterRows } from "./character-places.tsx"
import { says } from "./finish.tsx"
import { Around } from "./people.tsx"
import { Writing } from "./script-place.tsx"
import { editEpisode, newId, worldOf, type Episode, type Season } from "./show.ts"
import { Still } from "./stage-view.tsx"
import type { useShow } from "./store.ts"

const stateOf = (episode: Episode) => (episode.scenes.length ? says[sceneStage(episode.scenes.flatMap(({ shots }) => shots.map(({ life }) => life)))] : "Outline")

export function SeasonPlace({ store, season, section }: { store: ReturnType<typeof useShow>; season: Season; section: string }) {
  const { show, change, settle } = store
  const { go } = useContext(Around)
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const set = (name: string, edit: (now: Season) => Season) => change(name, (all) => ({ ...all, seasons: all.seasons.map((one) => (one.id === season.id ? edit(one) : one)) }), `${season.id}:${name}`)
  const outlined = useMemo(() => new Map(season.episodes.filter(({ scenes, happens }) => !scenes.length && happens.length).map(({ id, happens }) => [id, draftScenes(show, happens[0]!)[0]!.shots[0]!])), [season.episodes.map(({ id, happens, scenes }) => `${id}${happens[0]}${scenes.length}`).join()])
  const add = () => {
    const id = newId("episode")
    change("new episode", (all) => ({ ...all, seasons: all.seasons.map((one) => (one.id === season.id ? { ...one, episodes: [...one.episodes, { id, title: `Episode ${one.episodes.length + 1}`, theme: "", goal: "", happens: [], tension: [], scenes: [], music: [] }] } : one)) }))
    go("script", { episode: id })
  }
  return (
    <article className="st-page">
      <header className="st-title">
        <h1 className="title">{season.name}</h1>
        <Writing label="Theme of the season" value={season.theme} onChange={(event) => set("theme", (now) => ({ ...now, theme: event.target.value }))} onBlur={settle} />
      </header>
      {section === "story" ? (
        <section className="st-facts">
          <h2 className="heading">Story</h2>
          <Writing label="Story" value={season.story} onChange={(event) => set("story", (now) => ({ ...now, story: event.target.value }))} onBlur={settle} />
          <h2 className="heading">Episode by episode</h2>
          <ol>{season.episodes.map((one) => <li key={one.id}><button type="button" className="st-link" onClick={() => go("script", { episode: one.id })}>{one.title}</button><Writing label={`Goal of ${one.title}`} value={one.goal} onChange={(event) => change("goal", (all) => editEpisode(all, one.id, (now) => ({ ...now, goal: event.target.value })), `${one.id}:goal`)} onBlur={settle} /></li>)}</ol>
        </section>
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
          <Button look="bare" icon={<Plus aria-hidden />} onClick={add}>New episode</Button>
        </>
      )}
    </article>
  )
}
