import { Undo2, X } from "lucide-react"
import { useContext } from "react"
import { IconButton } from "../../src/index.ts"
import { Around } from "./people.tsx"
import type { Episode, Season } from "./show.ts"
import type { useShow } from "./store.ts"
import { dropKept, returnKept, type Kept } from "./writing.ts"

type Group = { id: string; name: string; where: string; season: string; episode: string | null; kept: readonly Kept[]; shelf: readonly Episode[] }

const groupsOf = (season: Season): readonly Group[] => [
  ...season.episodes.map((one, i): Group => ({ id: one.id, name: one.title || "Episode", where: `${season.name}, episode ${i + 1}`, season: season.id, episode: one.id, kept: (one.cuts ?? []).map((text, at) => ({ season: season.id, episode: one.id, at, text })), shelf: [] })),
  { id: season.id, name: "Story", where: season.name, season: season.id, episode: null, kept: (season.cuts ?? []).map((text, at) => ({ season: season.id, episode: null, at, text })), shelf: season.shelf ?? [] },
]

export function AsidePlace({ store, season, episode }: { store: ReturnType<typeof useShow>; season: Season | undefined; episode: Episode | undefined }) {
  const { show, change } = store
  const { go } = useContext(Around)
  const groups = (season ? [season] : show.seasons)
    .flatMap(groupsOf)
    .filter((one) => (one.kept.length > 0 || one.shelf.length > 0) && (!episode || one.episode === episode.id))
  const open = ({ season, episode }: { season: string; episode: string | null }, section?: string) => (episode ? go("script", { episode, section }) : go("season", { season, section: section ?? "story" }))
  const back = (one: Kept) => {
    const next = returnKept(show, one)
    const scenes = next.seasons.flatMap(({ episodes }) => episodes).find(({ id }) => id === one.episode)?.scenes
    change("put back", (all) => returnKept(all, one))
    open(one, scenes?.[scenes.length - 1]?.id)
  }
  const unshelve = (season: string, id: string) => {
    change("put back", (all) => ({ ...all, seasons: all.seasons.map((one) => (one.id === season ? { ...one, episodes: [...one.episodes, ...(one.shelf ?? []).filter((each) => each.id === id)], shelf: one.shelf?.filter((each) => each.id !== id) } : one)) }))
    go("season", { season, section: id })
  }
  return (
    <article className="st-page st-aside">
      <h1 className="title">Set aside</h1>
      {!groups.length && <p className="st-quiet">Nothing {episode ? "from this episode" : "yet"}. Select words on a page and set them aside, and they wait here.</p>}
      {groups.map((group) => (
        <section key={group.id} aria-label={group.name}>
          <h2 className="label"><button type="button" className="st-link" onClick={() => open(group)}>{group.name}</button> <span className="st-quiet small">{group.where}</span></h2>
          {group.shelf.map((one) => (
            <div key={one.id} className="st-kept">
              <p><b>{one.title}</b>{` and its ${one.scenes.length} ${one.scenes.length === 1 ? "scene" : "scenes"}`}</p>
              <span><IconButton name="Put back" onClick={() => unshelve(group.season, one.id)}><Undo2 aria-hidden /></IconButton></span>
            </div>
          ))}
          {group.kept.map((one) => (
            <div key={`${one.at}${one.text}`} className="st-kept">
              <p>{one.text.replace(/\n+/g, "\n")}</p>
              <span>
                <IconButton name="Put back" onClick={() => back(one)}><Undo2 aria-hidden /></IconButton>
                <IconButton name="Delete for good" onClick={() => change("delete", (all) => dropKept(all, one))}><X aria-hidden /></IconButton>
              </span>
            </div>
          ))}
        </section>
      ))}
    </article>
  )
}
