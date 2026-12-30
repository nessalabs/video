import { Plus } from "lucide-react"
import { useContext, useEffect, useMemo, useRef, type KeyboardEvent, type ReactNode } from "react"
import { Button, IconButton, walkLines, Writing, type PageHandle } from "../../src/index.ts"
import { sceneStage } from "../../src/studio/model/shot-life.ts"
import { AssetRows } from "./asset-places.tsx"
import { CharacterRows } from "./character-places.tsx"
import { draftScenes } from "./drafting.ts"
import { says } from "./finish.tsx"
import { Around } from "./people.tsx"
import { worldOf, type Episode, type Season } from "./show.ts"
import { Still } from "./stage-view.tsx"
import type { useShow } from "./store.ts"
import { WriteDesk } from "./write-desk.tsx"
import { blankEpisode, seasonBlocks, writeSeason } from "./writing.ts"

const stateOf = (episode: Episode) => (episode.scenes.length ? says[sceneStage(episode.scenes.flatMap(({ shots }) => shots.map(({ life }) => life)))] : "Outline")
const oneLine = (text: string) => text.replace(/\n/g, " ")

function onward(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  const all = [...event.currentTarget.closest(".st-page")!.querySelectorAll<HTMLElement>(".cr-writing, .cr-page-text")]
  all[all.indexOf(event.currentTarget) + 1]?.focus()
}

export function SeasonPlace({ store, season, section, active, episodes, asked, onAsked }: { store: ReturnType<typeof useShow>; season: Season; section: string; active: boolean; episodes: ReactNode; asked: string | null; onAsked: () => void }) {
  const { show, settle } = store
  const { go } = useContext(Around)
  const page = useRef<PageHandle>(null)
  const added = useRef<string | null>(null)
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const edit = (name: string, change: (now: Season) => Season, together?: string) => store.change(name, (all) => ({ ...all, seasons: all.seasons.map((one) => (one.id === season.id ? change(one) : one)) }), together)
  const set = (name: string, change: (now: Season) => Season) => edit(name, change, `${season.id}:${name}`)
  const outlined = useMemo(() => new Map(season.episodes.filter(({ scenes, happens }) => !scenes.length && happens[0]).map(({ id, happens }) => [id, draftScenes(show, happens[0]!)[0]!.shots[0]!])), [season.episodes.map(({ id, happens, scenes }) => `${id}${happens[0]}${scenes.length}`).join()])
  const add = () => {
    const episode = { ...blankEpisode(season.episodes.length + 1), title: section === "story" ? "" : `Episode ${season.episodes.length + 1}` }
    added.current = episode.id
    edit("new episode", (now) => ({ ...now, episodes: [...now.episodes, episode] }))
    return episode.id
  }
  useEffect(() => {
    const to = asked ?? added.current
    if (!to || section !== "story") return
    added.current = null
    page.current?.reveal(to, true)
    if (asked) onAsked()
  }, [asked, season.episodes.length, section])
  const title = <h1 className="title"><Writing className="title" label="Name of the season" value={season.name} onChange={(event) => set("season name", (now) => ({ ...now, name: oneLine(event.target.value) }))} onKeyDown={onward} onBlur={settle} /></h1>
  const header = (
    <header className="st-title">
      {title}
      <Writing label="Theme of the season" value={season.theme} placeholder="What it is about" onChange={(event) => set("theme", (now) => ({ ...now, theme: event.target.value }))} onKeyDown={onward} onBlur={settle} />
    </header>
  )
  if (section === "story") return (
    <WriteDesk
      store={store}
      active={active}
      name={season.name}
      hold={page}
      header={title}
      episodes={episodes}
      cuts={{
        texts: season.cuts ?? [],
        onTexts: (name, change) => edit(name, (now) => ({ ...now, cuts: change(now.cuts ?? []) })),
        shelf: season.shelf,
        onReturn: (id) => (edit("put back", (now) => ({ ...now, episodes: [...now.episodes, ...(now.shelf ?? []).filter((one) => one.id === id)], shelf: now.shelf?.filter((one) => one.id !== id) })), (added.current = id)),
      }}
      page={{
        label: "Story",
        blocks: seasonBlocks(season),
        headName: "Episode",
        hints: { head: "Title of the episode", lead: "What has changed by the end", text: "What happens" },
        onChange: (blocks) => edit("story", (now) => writeSeason(now, blocks), `${season.id}:story`),
        onSettle: settle,
        number: (i) => (season.episodes[i] ? <IconButton name={`Open the script of episode ${i + 1}`} onClick={() => go("script", { episode: season.episodes[i]!.id })}>{i + 1}</IconButton> : i + 1),
      }}
      foot={() => <Button look="bare" icon={<Plus aria-hidden />} onClick={add}>New episode</Button>}
    />
  )
  return (
    <article className="st-page" onKeyDown={walkLines}>
      {header}
      {section === "characters" ? (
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
