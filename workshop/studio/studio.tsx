import { Bot, Box, ChevronDown, Clapperboard, Download, FileText, FolderClosed, Inbox, Moon, PanelLeft, Play, Plus, Redo2, Sparkles, Sun, Undo2, User, Users } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Button, IconButton, MentionBox, Menu, Select, SideList, TabStrip, type SideItem } from "../../src/index.ts"
import { desk as newDesk, here, needsEpisode, step, type Desk, type DeskEvent, type Kind, type Place } from "../../src/studio/model/places.ts"
import { arrange, pageWidth } from "../../src/studio/model/room.ts"
import { ExportDialog } from "../editor/export-dialog.tsx"
import { AgentPanel } from "./agent-panel.tsx"
import { AssetPlace, AssetsPlace } from "./asset-places.tsx"
import { CharacterPlace, CharactersPlace } from "./character-places.tsx"
import { CreatePlace } from "./create-place.tsx"
import { newProject } from "./drafting.ts"
import type { Chosen } from "./edit-panel.tsx"
import { EditPlace } from "./edit-place.tsx"
import { InboxPlace } from "./inbox-place.tsx"
import { Around, type Go } from "./people.tsx"
import { SceneWindow } from "./scene-window.tsx"
import { ScriptPlace } from "./script-place.tsx"
import { SeasonPlace } from "./season-place.tsx"
import { assetOf, characterOf, episodeOf, episodesOf, firstName, lengthOf, numberOf, seasonOf, seasonsOf, second, startShow, type Show } from "./show.ts"
import { useShow } from "./store.ts"
import { useTalks } from "./talks.tsx"
import { useWidth } from "./use.ts"

type Focused = { scene: string; shot: string | null; edit: Chosen | null }

const icons: Record<Kind, ReactNode> = { inbox: <Inbox aria-hidden />, season: <FolderClosed aria-hidden />, edit: <Clapperboard aria-hidden />, script: <FileText aria-hidden />, characters: <Users aria-hidden />, character: <User aria-hidden />, assets: <Box aria-hidden />, asset: <Box aria-hidden />, create: <Sparkles aria-hidden /> }
const kinds = Object.keys(icons) as Kind[]
const listed = (rows: readonly [string, string][]): readonly SideItem[] => rows.map(([id, name]) => ({ id, name }))

function sectionsOf({ kind, episode }: Place, show: Show): readonly SideItem[] {
  if (kind === "season") return listed([["episodes", "Episodes"], ["story", "Story"], ["characters", "Characters"], ["assets", "Assets"]])
  if (kind === "character") return listed([["overview", "Overview"], ["story", "Story"], ["traits", "Traits"], ["looks", "Looks"], ["scenes", "Scenes"], ["consistency", "Consistency"]])
  if (kind === "asset") return listed([["clips", "Clips"], ["versions", "Versions"]])
  if (kind === "script") return listed([["goal", "Goal"], ...(episodeOf(show, episode)?.scenes.length ? [["pacing", "Pacing"] as [string, string]] : []), ["script", "Script"], ...(episodeOf(show, episode)?.scenes ?? []).map((scene, i): [string, string] => [scene.id, `${i + 1}  ${scene.name}`])])
  return []
}

const nameOf = (place: Place, show: Show) => {
  const episode = episodeOf(show, place.episode)
  if (place.kind === "edit" || place.kind === "script") return episode ? `${numberOf(show, episode.id)}  ${episode.title}` : "Episode"
  if (place.kind === "season") return seasonOf(show, place.season)?.name ?? "Season"
  if (place.kind === "character") return characterOf(show, place.open)?.name ?? "Character"
  if (place.kind === "asset") return assetOf(show, place.open)?.name ?? "Asset"
  return { inbox: "Inbox", characters: "Characters", assets: "Assets", create: "Create" }[place.kind]
}

const write = ({ kind, season, episode, open, section }: Place, scene: string | null) => `#/${[kind, season, episode, open ?? scene, section].map((part) => part ?? "-").join("/").replace(/(\/-)+$/, "")}`
function read(show: Show): { place: Place; scene: string | null } | null {
  const [kind, ...rest] = location.hash.slice(2).split("/")
  if (!kinds.includes(kind as Kind)) return null
  const [season, episode, open, section] = [0, 1, 2, 3].map((i) => (rest[i] && rest[i] !== "-" ? decodeURIComponent(rest[i]!) : null)) as [string | null, string | null, string | null, string | null]
  const scene = kind === "edit" && episodeOf(show, episode)?.scenes.some(({ id }) => id === open) ? open : null
  const found = kind === "character" ? characterOf(show, open) : kind === "asset" ? assetOf(show, open) : true
  return { place: { kind: found ? (kind as Kind) : kind === "character" ? "characters" : "assets", season, episode, open: found && kind !== "edit" ? open : null, section }, scene }
}

function start(): { desk: Desk; focused: Focused | null } {
  const seasons = seasonsOf(startShow)
  const asked = read(startShow)
  let now = newDesk({ kind: "edit", season: "s1", episode: "e3", open: null, section: null })
  if (asked) {
    now = step(newDesk(asked.place), { type: "go", kind: asked.place.kind, open: asked.place.open, section: asked.place.section }, seasons)
    return { desk: now, focused: asked.scene ? { scene: asked.scene, shot: null, edit: null } : null }
  }
  now = step(now, { type: "go", kind: "character", open: "mara", inNewTab: true }, seasons)
  return { desk: step(now, { type: "pick", tab: 1 }, seasons), focused: null }
}

export function Studio({ dark, onDark, onComponents }: { dark: boolean; onDark: (dark: boolean) => void; onComponents: () => void }) {
  const store = useShow()
  const { show, open: openShow } = store
  const talks = useTalks(store)
  const seasons = useMemo(() => seasonsOf(show), [show.seasons])
  const [first] = useState(start)
  const [desk, setDesk] = useState(first.desk)
  const [focused, setFocused] = useState<Focused | null>(first.focused)
  const [sides, setSides] = useState<{ edit: boolean; other: boolean } | null>(null)
  const [tucked, setTucked] = useState({ inbox: false, script: false })
  const [agent, setAgent] = useState(false)
  const [latest, setLatest] = useState<"sides" | "agent">("sides")
  const [watching, setWatching] = useState(false)
  const [asking, setAsking] = useState(false)
  const [others, setOthers] = useState<readonly Show[]>([])
  const [box, room] = useWidth()
  const seasonsNow = useRef(seasons)
  seasonsNow.current = seasons
  const send = useCallback((event: DeskEvent) => setDesk((now) => step(now, event, seasonsNow.current)), [])
  const place = here(desk)
  const visited = useRef(new Set<number>())
  visited.current.add(desk.active)

  const editing = place.kind === "edit"
  const sections = sectionsOf(place, show)
  const section = place.section ?? sections[0]?.id ?? null
  const wanted = sides ?? { edit: false, other: room >= 720 }
  const shown = arrange(room, { sides: wanted[editing ? "edit" : "other"], sections: sections.length > 0, agent, latest })
  const page = watching ? room : pageWidth(room, shown)
  const setSide = (on: boolean) => (setLatest("sides"), setSides({ ...wanted, [editing ? "edit" : "other"]: on }))
  const openAgent = (on: boolean) => (setLatest(on ? "agent" : "sides"), setAgent(on))

  const alone = useRef(false)
  alone.current = shown.alone
  const pending = useRef<Parameters<Go>[1] & { kind: Kind } | null>(null)
  const [asked, setAsked] = useState(0)
  const go = useCallback<Go>((kind, to = {}) => {
    pending.current = { ...to, kind }
    setAsked((n) => n + 1)
  }, [])
  useEffect(() => {
    const to = pending.current
    if (!to) return
    pending.current = null
    setWatching(false)
    if (to.kind !== "season" && to.inNewTab) send({ type: "go", kind: "inbox", inNewTab: true })
    if (to.season !== undefined) send({ type: "season", season: to.season })
    if (to.episode) send({ type: "episode", episode: to.episode })
    send({ type: "go", kind: to.kind, open: to.open, section: to.section, inNewTab: to.kind === "season" && to.inNewTab })
    setFocused(to.scene ? { scene: to.scene, shot: to.shot ?? null, edit: null } : null)
    if (alone.current) {
      setSides({ edit: false, other: false })
      setAgent(false)
    }
  }, [asked, send])

  useEffect(() => {
    const hash = write(place, editing ? (focused?.scene ?? null) : null)
    if (location.hash !== hash) history.replaceState(null, "", hash)
  }, [place, focused, editing])
  useEffect(() => {
    if (place.kind !== "script" || !place.section) return
    document.querySelector(`.st-place:not([hidden]) [id="${CSS.escape(place.section)}"]`)?.scrollIntoView({ block: "start" })
  }, [place])
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return
      if (event.key === "l" && !focused) {
        event.preventDefault()
        openAgent(!shown.agent)
      } else if (event.key === "\\" && !focused) {
        event.preventDefault()
        setSide(!shown.sides)
      } else if (event.key === "z" && !editing && !(event.target as HTMLElement).closest?.("input, textarea")) {
        event.preventDefault()
        store.undo()
      }
    }
    window.addEventListener("keydown", keys)
    return () => window.removeEventListener("keydown", keys)
  })

  const begin = (next: Show) => {
    setOthers((all) => [...all.filter(({ name }) => name !== next.name && name !== show.name), show])
    openShow(next)
    setFocused(null)
    setAsking(false)
    const at = next.seasons[0]!
    setDesk(newDesk({ kind: at.episodes[0]!.scenes.length ? "season" : "script", season: at.id, episode: at.episodes[0]!.scenes.length ? null : at.episodes[0]!.id, open: null, section: null }))
    visited.current = new Set()
  }

  const episode = episodeOf(show, place.episode)
  const scene = editing && focused ? episodesOf(show).flatMap(({ scenes }) => scenes).find(({ id }) => id === focused.scene) : undefined
  const home = scene && episodesOf(show).find(({ scenes }) => scenes.includes(scene))
  const pick = (id: string, inNewTab: boolean) => {
    if (id.startsWith("season:")) go("season", { season: id.slice(7), inNewTab })
    else go(id as Kind, { inNewTab })
  }
  const inEpisode = place.kind === "edit" || place.kind === "script" || (place.kind === "characters" && !!place.episode)
  const seesAll = place.kind === "characters" || place.kind === "assets"
  const filters = inEpisode || seesAll || place.kind === "season"

  const around = useMemo(() => ({ show, go }), [show, go])
  const draw = (at: Place, active: boolean): ReactNode => {
    const season = seasonOf(show, at.season) ?? show.seasons[0]!
    const mine = episodeOf(show, at.episode)
    const scope = mine ? [mine] : at.season ? season.episodes : undefined
    const part = at.section ?? sectionsOf(at, show)[0]?.id ?? ""
    if (at.kind === "inbox") return <InboxPlace store={store} episode={mine} tucked={tucked.inbox} onTuck={(inbox) => setTucked((now) => ({ ...now, inbox }))} />
    if (at.kind === "create") return <CreatePlace store={store} />
    if (at.kind === "season") return <SeasonPlace store={store} season={season} section={part} />
    if (at.kind === "characters") return <CharactersPlace show={show} episodes={scope} />
    if (at.kind === "assets") return <AssetsPlace show={show} episodes={scope} />
    if (at.kind === "character") {
      const one = characterOf(show, at.open)
      return one ? <CharacterPlace store={store} one={one} section={part} /> : <CharactersPlace show={show} episodes={scope} />
    }
    if (at.kind === "asset") {
      const asset = assetOf(show, at.open)
      return asset ? <AssetPlace store={store} asset={asset} section={part} /> : <AssetsPlace show={show} episodes={scope} />
    }
    if (!mine) return null
    if (at.kind === "script" || !mine.scenes.length) return <ScriptPlace store={store} episode={mine} tucked={tucked.script} onTuck={(script) => setTucked((now) => ({ ...now, script }))} />
    return <EditPlace store={store} episode={mine} busy={!active || !!focused} watching={active && watching} onWatching={setWatching} onOpen={(scene, shot, edit) => setFocused({ scene, shot, edit: edit ?? null })} />
  }

  if (asking) return <Begin onBegin={(text) => begin(newProject(text))} onBack={() => setAsking(false)} />
  return (
    <Around.Provider value={around}>
      <div className="cr-root st body" ref={box}>
        <header className="st-top">
          <IconButton name={shown.sides ? "Hide sidebars" : "Show sidebars"} keys="⌘\" aria-expanded={shown.sides} onClick={() => setSide(!shown.sides)}><PanelLeft aria-hidden /></IconButton>
          <TabStrip label="Tabs" tabs={desk.tabs.map(({ id, place: at }) => ({ id: `${id}`, name: nameOf(at, show), icon: icons[at.kind] }))} active={`${desk.active}`} onPick={(id) => (setWatching(false), send({ type: "pick", tab: Number(id) }))} onClose={(id) => send({ type: "close", tab: Number(id) })} onNew={() => send({ type: "new" })} />
          <span className="st-gap" />
          <Button className="st-agent-button" icon={<Bot aria-hidden />} aria-expanded={shown.agent} onClick={() => openAgent(!shown.agent)}>Agent</Button>
        </header>
        <div className="st-body" data-alone={(shown.alone && !watching) || undefined}>
          {shown.sides && !watching && (
            <div className="st-sides">
              <aside className="st-side">
                <Menu
                  items={[
                    { name: "New series", icon: <Plus />, onSelect: () => setAsking(true) },
                    { name: "New movie, coming soon", disabled: true },
                    { name: "New YouTube channel, coming soon", disabled: true },
                    ...(others.length ? ["divider" as const, ...others.map((one) => ({ name: one.name, onSelect: () => begin(one) }))] : []),
                    "divider",
                    { name: dark ? "Light" : "Dark", icon: dark ? <Sun /> : <Moon />, onSelect: () => onDark(!dark) },
                    { name: "Components", onSelect: onComponents },
                  ]}
                >
                  <button type="button" className="st-project label">{show.name}<ChevronDown aria-hidden /></button>
                </Menu>
                <SideList
                  label="Project"
                  current={place.kind === "season" || needsEpisode(place.kind) ? `season:${place.season}` : place.kind === "character" ? "characters" : place.kind === "asset" ? "assets" : place.kind}
                  onPick={pick}
                  groups={[
                    { items: [{ id: "inbox", name: "Inbox", icon: icons.inbox }, { id: "characters", name: "Characters", icon: icons.characters }, { id: "assets", name: "Assets", icon: icons.assets }] },
                    { name: "Seasons", items: show.seasons.map(({ id, name }) => ({ id: `season:${id}`, name, icon: icons.season })) },
                  ]}
                />
              </aside>
              {shown.sections && <aside className="st-side" data-second><h2 className="label">{nameOf(place, show)}</h2><SideList label={`${nameOf(place, show)} sections`} current={section} onPick={(id) => send({ type: "section", section: id })} groups={[{ items: sections }]} /></aside>}
            </div>
          )}
          <div className="st-main">
            {filters && !watching && (
              <div className="st-bar">
                <Select look="bare" label="Season" value={place.season ?? "all"} options={[...(seesAll ? [{ value: "all", name: "All seasons" }] : []), ...show.seasons.map(({ id, name }) => ({ value: id, name }))]} onChange={(id) => send({ type: "season", season: id === "all" ? null : id })} />
                {place.kind !== "season" && place.season && <Select look="bare" label="Episode" value={place.episode ?? "all"} options={[...(seesAll ? [{ value: "all", name: "All episodes" }] : []), ...(seasonOf(show, place.season)?.episodes ?? []).map((one, i) => ({ value: one.id, name: `${i + 1}  ${one.title}` }))]} onChange={(id) => (setFocused(null), send({ type: "episode", episode: id === "all" ? null : id }))} />}
                {(inEpisode || place.kind === "season") && (
                  <nav className="st-places" aria-label="Episode">
                    {([["edit", "Edit"], ["script", "Script"], ["characters", "Characters"]] as const).filter(([kind]) => place.kind !== "season" || kind !== "characters").map(([kind, name]) => <button key={kind} type="button" className="label" aria-current={place.kind === kind ? "page" : undefined} onClick={(event) => go(kind, { inNewTab: event.metaKey || event.ctrlKey })}>{name}</button>)}
                  </nav>
                )}
                <span className="st-gap" />
                <IconButton name={store.last ? `Undo ${store.last}` : "Undo"} keys="⌘Z" disabled={!store.last} onClick={store.undo}><Undo2 aria-hidden /></IconButton>
                <IconButton name={store.next ? `Redo ${store.next}` : "Redo"} keys="⇧⌘Z" disabled={!store.next} onClick={store.redo}><Redo2 aria-hidden /></IconButton>
                {editing && !!episode?.scenes.length && (
                  <>
                    <IconButton name="Watch" onClick={() => setWatching(true)}><Play aria-hidden /></IconButton>
                    <ExportDialog name={episode.title} trigger={<Button aria-label="Export" icon={<Download aria-hidden />}>{page < 640 ? null : "Export"}</Button>} length={lengthOf(episode.scenes.flatMap(({ shots }) => shots)) / second} />
                  </>
                )}
              </div>
            )}
            {watching && <Button className="st-watch-end" onClick={() => setWatching(false)}>Done</Button>}
            {!shown.sections && !editing && sections.length > 0 && <nav className="st-sections" aria-label="Sections">{sections.map((one) => <button key={one.id} type="button" className="body" aria-current={one.id === section ? "page" : undefined} onClick={() => send({ type: "section", section: one.id })}>{one.name}</button>)}</nav>}
            {desk.tabs.filter(({ id }) => visited.current.has(id)).map((tab) => (
              <div key={tab.id} className="st-place" hidden={tab.id !== desk.active}>
                <PlaceKey key={`${tab.place.kind}-${tab.place.open}-${needsEpisode(tab.place.kind) ? tab.place.episode : tab.place.season}`}>{draw(tab.place, tab.id === desk.active)}</PlaceKey>
              </div>
            ))}
          </div>
          {shown.agent && !watching && <AgentPanel store={store} episode={episode ?? seasonOf(show, place.season)?.episodes[0]} onClose={() => openAgent(false)} />}
        </div>
        {scene && home && <SceneWindow key={scene.id} store={store} talks={talks} episode={home} scene={scene} startShot={focused!.shot} startEdit={focused!.edit} onScene={(id) => setFocused({ scene: id, shot: null, edit: null })} onClose={() => setFocused(null)} />}
      </div>
    </Around.Provider>
  )
}

const PlaceKey = ({ children }: { children: ReactNode }) => <>{children}</>

function Begin({ onBegin, onBack }: { onBegin: (text: string) => void; onBack: () => void }) {
  const [text, setText] = useState("")
  return (
    <main className="cr-root st-begin body">
      <h1 className="title">What is the series about?</h1>
      <MentionBox label="What the series is about" placeholder="Two sisters inherit a lighthouse nobody trusts" value={text} onChange={setText} onSend={onBegin} people={[]} />
      <Button look="bare" onClick={onBack}>Cancel</Button>
    </main>
  )
}
