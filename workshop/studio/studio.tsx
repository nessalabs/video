import { ArrowLeft, ArrowRight, Bot, Box, ChevronDown, Clapperboard, Download, FileText, FolderClosed, Inbox, Moon, PanelLeft, Play, Plus, Redo2, Scissors, Sparkles, Sun, Undo2, User, Users } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Button, IconButton, MentionBox, Menu, Select, SideList, TabStrip, type SideGroup, type SideItem } from "../../src/index.ts"
import { desk as newDesk, here, needsEpisode, step, type Desk, type DeskEvent, type Kind, type Place } from "../../src/studio/model/places.ts"
import { arrange, pageWidth } from "../../src/studio/model/room.ts"
import { ExportDialog } from "../editor/export-dialog.tsx"
import { AgentPanel } from "./agent-panel.tsx"
import { AsidePlace } from "./aside-place.tsx"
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
import { assetOf, characterOf, editEpisode, episodeOf, episodesOf, firstName, lengthOf, numberOf, seasonOf, seasonsOf, second, startShow, type Season, type Show } from "./show.ts"
import { useShow } from "./store.ts"
import { useTalks } from "./talks.tsx"
import { useRoom } from "./use.ts"
import { blankEpisode, blankScene, blankSeason, putScenes, setSceneAside } from "./writing.ts"

type Focused = { scene: string; shot: string | null; edit: Chosen | null }

const icons: Record<Kind, ReactNode> = { inbox: <Inbox aria-hidden />, season: <FolderClosed aria-hidden />, edit: <Clapperboard aria-hidden />, script: <FileText aria-hidden />, characters: <Users aria-hidden />, character: <User aria-hidden />, assets: <Box aria-hidden />, asset: <Box aria-hidden />, aside: <Scissors aria-hidden />, create: <Sparkles aria-hidden /> }
const kinds = Object.keys(icons) as Kind[]
const listed = (rows: readonly [string, string][]): readonly SideItem[] => rows.map(([id, name]) => ({ id, name }))

function sectionsOf({ kind }: Place): readonly SideItem[] {
  if (kind === "season") return listed([["episodes", "Overview"], ["story", "Story"], ["characters", "Characters"], ["assets", "Assets"]])
  if (kind === "character") return listed([["overview", "Overview"], ["story", "Story"], ["traits", "Traits"], ["looks", "Looks"], ["scenes", "Scenes"], ["consistency", "Consistency"]])
  if (kind === "asset") return listed([["clips", "Clips"], ["versions", "Versions"]])
  return []
}
const partsOf = ({ kind, episode, season, section }: Place, show: Show) => listed(
  kind === "script" ? (episodeOf(show, episode)?.scenes ?? []).map(({ id, name }, i): [string, string] => [id, `${i + 1}  ${name || "Scene"}`])
  : kind === "season" && inStory(section, seasonOf(show, season)) ? (seasonOf(show, season)?.episodes ?? []).map(({ id, title }, i): [string, string] => [id, `${i + 1}  ${title || "Episode"}`])
  : [],
)
const inStory = (section: string | null, season: Season | undefined) => section === "story" || !!season?.episodes.some(({ id }) => id === section)
const pageOf = ({ kind, open, season, episode }: Place) => `${kind}-${open}-${needsEpisode(kind) ? episode : season}`

const nameOf = (place: Place, show: Show) => {
  const episode = episodeOf(show, place.episode)
  if (place.kind === "edit" || place.kind === "script") return episode ? `${numberOf(show, episode.id)}  ${episode.title}` : "Episode"
  if (place.kind === "season") return seasonOf(show, place.season)?.name ?? "Season"
  if (place.kind === "character") return characterOf(show, place.open)?.name ?? "Character"
  if (place.kind === "asset") return assetOf(show, place.open)?.name ?? "Asset"
  return { inbox: "Inbox", characters: "Characters", assets: "Assets", aside: "Set aside", create: "Create" }[place.kind]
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
  const [moving, setMoving] = useState(false)
  const [reading, setReading] = useState<string | null>(null)
  const [named, setNamed] = useState<string | null>(null)
  const [agent, setAgent] = useState(false)
  const [latest, setLatest] = useState<"sides" | "agent">("sides")
  const [watching, setWatching] = useState(false)
  const [alone, setAlone] = useState(false)
  const [tools, setTools] = useState<HTMLElement | null>(null)
  const [typing, setTyping] = useState(false)
  const [asking, setAsking] = useState(false)
  const [others, setOthers] = useState<readonly Show[]>([])
  const [box, room] = useRoom()
  const seasonsNow = useRef(seasons)
  seasonsNow.current = seasons
  const send = useCallback((event: DeskEvent) => setDesk((now) => step(now, event, seasonsNow.current)), [])
  useEffect(() => send({ type: "changed" }), [seasons, send])
  const place = here(desk)
  const tab = desk.tabs.find(({ id }) => id === desk.active)!
  const visited = useRef(new Set<number>())
  visited.current.add(desk.active)

  const editing = place.kind === "edit"
  const sections = sectionsOf(place)
  const section = place.section ?? sections[0]?.id ?? null
  const wanted = sides ?? { edit: false, other: room >= 720 }
  const parts = partsOf(place, show)
  const writes = place.kind === "script" || (place.kind === "season" && inStory(place.section, seasonOf(show, place.season)))
  const shown = arrange(room, { sides: wanted[editing ? "edit" : "other"], sections: place.kind === "script", agent, latest })
  const bare = watching || alone
  const page = bare ? room : pageWidth(room, shown)
  const setSide = (on: boolean, sliding = false) => {
    setMoving(sliding)
    setLatest("sides")
    setSides({ ...wanted, [editing ? "edit" : "other"]: on })
  }
  useEffect(() => {
    if (!moving) return
    const timer = setTimeout(() => setMoving(false), 320)
    return () => clearTimeout(timer)
  }, [moving, shown.sides])
  const openAgent = (on: boolean) => (setLatest(on ? "agent" : "sides"), setAgent(on))

  const covered = useRef(false)
  covered.current = shown.alone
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
    setAlone(false)
    send({ type: "go", kind: to.kind, season: to.season, episode: to.episode, open: to.open, section: to.section, inNewTab: to.inNewTab })
    setFocused(to.scene ? { scene: to.scene, shot: to.shot ?? null, edit: null } : null)
    if (covered.current) {
      setSides({ edit: false, other: false })
      setAgent(false)
    }
  }, [asked, send])

  useEffect(() => {
    const hash = write(place, editing ? (focused?.scene ?? null) : null)
    if (location.hash !== hash) history.replaceState(null, "", hash)
  }, [place, focused, editing])
  const moves = useRef<"back" | "forward" | null>(null)
  const seen = useRef(new Map<string, number>())
  const showing = `${desk.active} ${pageOf(place)}`
  const shownBefore = useRef(showing)
  const jumped = useRef(0)
  const scrolled = (id: number, at: Place, scroller: HTMLElement) => {
    seen.current.set(`${id} ${pageOf(at)}`, scroller.scrollTop)
    if (!writes || id !== desk.active || performance.now() - jumped.current < 200) return
    const top = scroller.getBoundingClientRect().top + 90
    const passed = parts.filter((one) => (scroller.querySelector(`[id="${CSS.escape(one.id)}"]`)?.getBoundingClientRect().top ?? Infinity) <= top)
    const ended = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4
    setReading((ended ? parts[parts.length - 1] : passed[passed.length - 1])?.id ?? (place.kind === "script" ? parts[0]?.id : null) ?? null)
  }
  useLayoutEffect(() => {
    const scroller = document.querySelector<HTMLElement>(".st-place:not([hidden])")
    const elsewhere = shownBefore.current !== showing
    const sameTab = shownBefore.current.split(" ")[0] === `${desk.active}`
    setReading(null)
    jumped.current = performance.now()
    const kept = moves.current ? seen.current.get(showing) : undefined
    shownBefore.current = showing
    moves.current = null
    if (!scroller) return
    if (elsewhere && kept !== undefined) scroller.scrollTop = kept
    else if (writes && place.section && place.section !== "story") scroller.querySelector(`[id="${CSS.escape(place.section)}"]`)?.scrollIntoView({ block: "start" })
    else if (elsewhere && sameTab) scroller.scrollTop = 0
  }, [place, showing])
  const travel = (type: "back" | "forward") => {
    moves.current = type
    setWatching(false)
    setAlone(false)
    setFocused(null)
    send({ type })
  }
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape" && alone && !(event.target as HTMLElement).closest?.("[role=menu], [role=listbox]")) return setAlone(false)
      if (!(event.metaKey || event.ctrlKey) || (event.shiftKey && event.key.toLowerCase() !== "z") || event.altKey) return
      if (event.key === "l" && !focused) {
        event.preventDefault()
        openAgent(!shown.agent)
      } else if (event.key === "\\" && !focused) {
        event.preventDefault()
        setSide(!shown.sides)
      } else if ((event.key === "[" || event.key === "]") && !focused) {
        event.preventDefault()
        travel(event.key === "[" ? "back" : "forward")
      } else if (event.key === "." && writes) {
        event.preventDefault()
        setAlone(!alone)
      } else if (event.key.toLowerCase() === "z" && !editing && !(event.target as HTMLElement).closest?.("input, textarea")) {
        event.preventDefault()
        if (event.shiftKey) store.redo()
        else store.undo()
      }
    }
    window.addEventListener("keydown", keys)
    return () => window.removeEventListener("keydown", keys)
  })

  useEffect(() => {
    if (!typing) return
    const back = (event: Event) => {
      if (event instanceof PointerEvent && event.type === "pointermove" && !event.movementX && !event.movementY) return
      if (event.type === "focusin" && (event.target as HTMLElement).closest?.(".cr-page-text")) return
      setTyping(false)
    }
    const all = ["pointermove", "pointerdown", "focusin"] as const
    for (const name of all) window.addEventListener(name, back)
    return () => all.forEach((name) => window.removeEventListener(name, back))
  }, [typing])
  useEffect(() => setTyping(false), [showing])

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
    else go(id as Kind, { inNewTab, ...(id === "aside" ? { season: null } : {}) })
  }
  const inEpisode = place.kind === "edit" || place.kind === "script" || (place.kind === "characters" && !!place.episode)
  const seesAll = place.kind === "characters" || place.kind === "assets" || place.kind === "aside"
  const filters = place.kind === "edit" || seesAll

  const onReading = useCallback((part: string | null) => {
    jumped.current = performance.now()
    setReading(part)
  }, [])
  const around = useMemo(() => ({ show, go, tools, alone, onAlone: setAlone, onReading }), [show, go, tools, alone, onReading])
  const draw = (at: Place, active: boolean): ReactNode => {
    const season = seasonOf(show, at.season) ?? show.seasons[0]!
    const mine = episodeOf(show, at.episode)
    const scope = mine ? [mine] : at.season ? season.episodes : undefined
    const part = at.section ?? sectionsOf(at)[0]?.id ?? ""
    if (at.kind === "inbox") return <InboxPlace store={store} episode={mine} />
    if (at.kind === "create") return <CreatePlace store={store} />
    if (at.kind === "season") return <SeasonPlace store={store} season={season} section={inStory(at.section, season) ? "story" : part} active={active} episodes={active ? partsList : null} asked={active ? named : null} onAsked={() => setNamed(null)} />
    if (at.kind === "characters") return <CharactersPlace show={show} episodes={scope} />
    if (at.kind === "assets") return <AssetsPlace show={show} episodes={scope} />
    if (at.kind === "aside") return <AsidePlace store={store} season={seasonOf(show, at.season)} episode={mine} />
    if (at.kind === "character") {
      const one = characterOf(show, at.open)
      return one ? <CharacterPlace store={store} one={one} section={part} /> : <CharactersPlace show={show} episodes={scope} />
    }
    if (at.kind === "asset") {
      const asset = assetOf(show, at.open)
      return asset ? <AssetPlace store={store} asset={asset} section={part} /> : <AssetsPlace show={show} episodes={scope} />
    }
    if (!mine) return null
    if (at.kind === "script" || !mine.scenes.length) return <ScriptPlace store={store} episode={mine} active={active} asked={active ? named : null} onAsked={() => setNamed(null)} />
    return <EditPlace store={store} episode={mine} busy={!active || !!focused} watching={active && watching} onWatching={setWatching} onOpen={(scene, shot, edit) => setFocused({ scene, shot, edit: edit ?? null })} />
  }

  const newScene = () => {
    if (!episode) return
    const scene = { ...blankScene(episode, null), name: "" }
    store.change("new scene", (all) => putScenes(all, episode.id, null, [scene]))
    setNamed(scene.id)
    if (covered.current) setSides({ edit: false, other: false })
  }
  const newSeason = () => {
    const season = blankSeason(show.seasons.length + 1)
    store.change("new season", (all) => ({ ...all, seasons: [...all.seasons, season] }))
    go("season", { season: season.id, section: "story" })
  }
  const moved = <One extends { id: string }>(all: readonly One[], id: string, before: string | null): One[] => {
    const rest = all.filter((one) => one.id !== id)
    const at = before ? rest.findIndex((one) => one.id === before) : rest.length
    return [...rest.slice(0, at), all.find((one) => one.id === id)!, ...rest.slice(at)]
  }
  const mySeason = seasonOf(show, place.season)
  const newEpisode = () => {
    if (!mySeason) return
    const one = { ...blankEpisode(mySeason.episodes.length + 1), title: "" }
    store.change("new episode", (all) => ({ ...all, seasons: all.seasons.map((now) => (now.id === mySeason.id ? { ...now, episodes: [...now.episodes, one] } : now)) }))
    setNamed(one.id)
    if (covered.current) setSides({ edit: false, other: false })
  }
  const partsGroup: SideGroup | null = place.kind === "script" ? {
    name: "Scenes", items: parts, add: { name: "New scene", onAdd: newScene },
    onMove: (id, before) => store.change("move scene", (all) => editEpisode(all, episode!.id, (now) => {
      const scenes = moved(now.scenes, id, before)
      return { ...now, scenes, tension: scenes.map((one) => now.tension[now.scenes.indexOf(one)] ?? 0.5) }
    })),
    act: { name: "Set aside", icon: <Scissors aria-hidden />, onAct: (id) => store.change("set aside", (all) => setSceneAside(all, episode!.id, id)) },
  } : parts.length ? {
    name: "Episodes", items: parts, add: { name: "New episode", onAdd: newEpisode },
    onMove: (id, before) => store.change("move episode", (all) => ({ ...all, seasons: all.seasons.map((now) => (now.id === mySeason!.id ? { ...now, episodes: moved(now.episodes, id, before) } : now)) })),
  } : null
  const project: readonly SideGroup[] = [
    { items: [{ id: "inbox", name: "Inbox", icon: icons.inbox }, { id: "characters", name: "Characters", icon: icons.characters }, { id: "assets", name: "Assets", icon: icons.assets }, { id: "aside", name: "Set aside", icon: icons.aside }] },
    { name: "Seasons", add: { name: "New season", onAdd: newSeason }, items: show.seasons.map(({ id, name }) => ({ id: `season:${id}`, name, icon: icons.season })) },
  ]
  const partsList = partsGroup && <SideList label={partsGroup.name!} current={reading ?? place.section ?? parts[0]?.id ?? null} onPick={(id) => send({ type: "section", section: id })} groups={[place.kind === "season" ? { ...partsGroup, name: undefined, add: undefined } : partsGroup]} />
  const sidesOpen = shown.sides && !bare
  const sectionsOpen = shown.sections && !bare

  if (asking) return <Begin onBegin={(text) => begin(newProject(text))} onBack={() => setAsking(false)} />
  return (
    <Around.Provider value={around}>
      <div className="cr-root st body" ref={box} data-open={sidesOpen || undefined} data-alone={(shown.alone && !bare && (shown.sides ? "sides" : "agent")) || undefined} data-moving={moving || undefined} data-bare={alone || undefined} data-typing={(typing && writes) || undefined} onKeyDown={(event) => writes && event.key.length === 1 && !event.metaKey && !event.ctrlKey && (event.target as HTMLElement).closest(".cr-page-text") && setTyping(true)}>
        <div className="st-nav">
          <IconButton name={shown.sides ? "Hide sidebar" : "Show sidebar"} keys="⌘\" aria-expanded={shown.sides} onClick={() => setSide(!shown.sides, true)}><PanelLeft aria-hidden /></IconButton>
          <IconButton name="Back" keys="⌘[" disabled={!tab.back.length} onClick={() => travel("back")}><ArrowLeft aria-hidden /></IconButton>
          <IconButton name="Forward" keys="⌘]" disabled={!tab.ahead.length} onClick={() => travel("forward")}><ArrowRight aria-hidden /></IconButton>
        </div>
        <div className="st-sides" inert={!sidesOpen}>
          <aside className="st-side" aria-label="Sidebar">
            <Menu
              items={[
                { name: "New series", icon: <Plus />, onSelect: () => setAsking(true) },
                ...(others.length ? ["divider" as const, ...others.map((one) => ({ name: one.name, onSelect: () => begin(one) }))] : []),
                "divider",
                { name: dark ? "Light" : "Dark", icon: dark ? <Sun /> : <Moon />, onSelect: () => onDark(!dark) },
                { name: "Components", onSelect: onComponents },
              ]}
            >
              <button type="button" className="st-project label">{show.name}<ChevronDown aria-hidden /></button>
            </Menu>
            <SideList label="Project" current={place.kind === "season" || needsEpisode(place.kind) ? `season:${place.season}` : place.kind === "character" ? "characters" : place.kind === "asset" ? "assets" : place.kind} onPick={pick} groups={project} />
          </aside>
        </div>
        <div className="st-right">
          <header className="st-top">
            <TabStrip label="Tabs" tabs={desk.tabs.map(({ id, place: at }) => ({ id: `${id}`, name: nameOf(at, show), icon: icons[at.kind] }))} active={`${desk.active}`} onPick={(id) => (setWatching(false), send({ type: "pick", tab: Number(id) }))} onClose={(id) => send({ type: "close", tab: Number(id) })} onNew={() => send({ type: "new" })} />
            <span className="st-gap" />
            {writes && (
              <>
                {place.kind === "script" && <Select look="bare" label="Page" value="script" options={pages} onChange={(kind) => kind !== "script" && go(kind as Page)} />}
                <span className="st-corner" ref={setTools} />
              </>
            )}
            <Button className="st-agent-button" icon={<Bot aria-hidden />} aria-expanded={shown.agent} aria-label="Agent" onClick={() => openAgent(!shown.agent)}><span>Agent</span></Button>
          </header>
          <div className="st-body">
            {place.kind === "script" && mySeason && partsGroup && (
              <aside className="st-within" inert={!sectionsOpen} data-open={sectionsOpen || undefined}>
                <div>
                  <h2 className="label"><Select look="bare" label="Episode" value={place.episode!} options={mySeason.episodes.map((one, i) => ({ value: one.id, name: `${i + 1}  ${one.title || "Episode"}` }))} onChange={(id) => send({ type: "episode", episode: id })} /></h2>
                  {partsList}
                </div>
              </aside>
            )}
            <div className="st-main">
              {filters && !bare && (
                <div className="st-bar">
                  <Select look="bare" label="Season" value={place.season ?? "all"} options={[...(seesAll ? [{ value: "all", name: "All seasons" }] : []), ...show.seasons.map(({ id, name }) => ({ value: id, name }))]} onChange={(id) => send({ type: "season", season: id === "all" ? null : id })} />
                  {place.season && <Select look="bare" label="Episode" value={place.episode ?? "all"} options={[...(seesAll ? [{ value: "all", name: "All episodes" }] : []), ...(seasonOf(show, place.season)?.episodes ?? []).map((one, i) => ({ value: one.id, name: `${i + 1}  ${one.title}` }))]} onChange={(id) => (setFocused(null), send({ type: "episode", episode: id === "all" ? null : id }))} />}
                  {inEpisode && <Select look="bare" label="Page" value={place.kind} options={pages} onChange={(kind) => kind !== place.kind && go(kind as Page)} />}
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
              {bare && <Button className="st-watch-end" onClick={() => (setWatching(false), setAlone(false))}>Done</Button>}
              {!bare && sections.length > 0 && <nav className="st-sections" aria-label="Sections">{sections.map((one) => <button key={one.id} type="button" className="body" aria-current={one.id === (writes ? "story" : section) ? "page" : undefined} onClick={() => send({ type: "section", section: one.id })}>{one.name}</button>)}</nav>}
              {desk.tabs.filter(({ id }) => visited.current.has(id)).map((tab) => (
                <div key={tab.id} className="st-place" data-scrolls hidden={tab.id !== desk.active} onScroll={(event) => event.target === event.currentTarget && scrolled(tab.id, tab.place, event.currentTarget)}>
                  <PlaceKey key={pageOf(tab.place)}>{draw(tab.place, tab.id === desk.active)}</PlaceKey>
                </div>
              ))}
            </div>
            {shown.agent && !bare && <AgentPanel store={store} episode={episode ?? seasonOf(show, place.season)?.episodes[0]} onClose={() => openAgent(false)} />}
          </div>
        </div>
        {scene && home && <SceneWindow key={scene.id} store={store} talks={talks} episode={home} scene={scene} startShot={focused!.shot} startEdit={focused!.edit} onScene={(id) => setFocused({ scene: id, shot: null, edit: null })} onClose={() => setFocused(null)} />}
      </div>
    </Around.Provider>
  )
}

type Page = "edit" | "script" | "characters"
const pages: { value: Page; name: string }[] = [{ value: "edit", name: "Edit" }, { value: "script", name: "Script" }, { value: "characters", name: "Characters" }]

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
