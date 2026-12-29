import { Clapperboard, Download, Magnet, Moon, PanelLeft, PanelRight, Redo2, Scissors, Shapes, SlidersHorizontal, Sun, Trash2, Undo2 } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Button, captionLooks, Caption, Divider, IconButton, LevelMeter, Menu, Scrubber, Tabs, Timeline, Transport, Viewer, ZoomControl, type ClipSpan } from "../../src/index.ts"
import { end } from "../../src/timeline/model/clips.ts"
import { cut, insert, remove, split } from "../../src/timeline/model/edits.ts"
import { AdjustPanel } from "./adjust-panel.tsx"
import { AssistantPanel } from "./assistant-panel.tsx"
import { CaptionsPanel } from "./captions-panel.tsx"
import { usePlayback } from "./clock.ts"
import { ExportDialog } from "./export-dialog.tsx"
import { Footage } from "./footage.tsx"
import { LibraryPanel } from "./library-panel.tsx"
import { MakePanel, useTakes } from "./make-panel.tsx"
import { byId, joins, media, newId, place, project as first, rate, second, speech, suggestions, type Look, type Media, type Project } from "./sample.ts"
import { lengthOf, onTimeline, placed, useProject } from "./store.ts"

const zoomRange = { min: 0.4, max: 24 }
const spoken = ["titles", "captions", "picture", "voice"]
const saysNothing = "input, textarea, select, button, [contenteditable], [role=menuitem], [role=option], [role=slider], [role=separator], [role=switch], [role=dialog]"

function useWidth() {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(1440)
  useEffect(() => {
    if (!box.current) return
    const watcher = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width))
    watcher.observe(box.current)
    return () => watcher.disconnect()
  }, [])
  return [box, width] as const
}

export function Editor({ dark, onDark, onComponents }: { dark: boolean; onDark: (dark: boolean) => void; onComponents: () => void }) {
  const [box, width] = useWidth()
  const { project, last, next, change, settle, undo, redo } = useProject(first)
  const length = lengthOf(project)
  const { frame, playing, looping, setPlaying, setLooping, seek } = usePlayback(length, rate.num / rate.den, 168)
  const [selected, setSelected] = useState<readonly string[]>(() => [first.clips.find((clip) => clip.media === "dunes")!.id])
  const [zoom, setZoom] = useState(1.5)
  const [snapping, setSnapping] = useState(true)
  const [left, setLeft] = useState("media")
  const [right, setRight] = useState("adjust")
  const [sizes, setSizes] = useState({ left: 296, right: 304, down: 312 })
  const [open, setOpen] = useState<{ left: boolean; right: boolean }>({ left: true, right: true })
  const [shown, setShown] = useState<string | null>(null)
  const takes = useTakes()
  const items = useMemo(() => [...takes.media, ...media], [takes.media])

  const narrow = width < 980
  const small = width < 640
  const showLeft = narrow ? open.left && !open.right : open.left
  const showRight = open.right
  useEffect(() => {
    if (narrow) setOpen({ left: false, right: false })
    else setOpen({ left: true, right: true })
  }, [narrow])
  const toggle = (side: "left" | "right") => setOpen((now) => (narrow ? { left: side === "left" && !now.left, right: side === "right" && !now.right } : { ...now, [side]: !now[side] }))

  const chosen = project.clips.filter((clip) => selected.includes(clip.id))
  const lead = chosen.length === 1 ? chosen[0]! : null
  const setClip = useCallback((clip: ClipSpan) => change("move", (now) => placed(now, clip)), [change])
  const setLook = (look: Partial<Look>) => {
    if (!lead) return
    change("adjustment", (now) => ({ ...now, clips: now.clips.map((clip) => (clip.id === lead.id ? { ...clip, look: { ...clip.look, ...look } } : clip)) }), `${lead.id}:${Object.keys(look).join()}`)
  }
  const drop = (ids: readonly string[]) => {
    change("delete", (now) => remove(now, ids))
    setSelected([])
  }
  const splitHere = () => {
    const under = project.clips.filter((clip) => frame > clip.start && frame < end(clip))
    const ids = under.filter((clip) => selected.includes(clip.id)).map(({ id }) => id)
    const targets = ids.length ? ids : under.filter((clip) => clip.track === "picture").map(({ id }) => id)
    change("split", (now) => split(now, targets, frame, newId))
  }
  const add = (item: Media, at = frame, track?: string) => {
    if (item.missing) return
    const wanted = project.tracks.find((row) => row.id === track && row.kind === item.kind) ?? project.tracks.find((row) => row.kind === item.kind)
    if (!wanted || wanted.locked) return
    const clip = place(item, wanted.id, at)
    change("add", (now) => insert(now, clip))
    setSelected([clip.id])
  }
  const cutSpeech = (name: string, ranges: readonly { from: number; to: number }[]) =>
    change(name, (now) => {
      const open = now.tracks.filter((track) => spoken.includes(track.id) && !track.locked).map(({ id }) => id)
      return [...ranges]
        .sort((a, b) => b.from - a.from)
        .reduce<Project>((at, range) => {
          const found = onTimeline(at, "narration", range.from, range.to)
          return found ? cut(at, found.from, found.to, open, newId) : at
        }, now)
    })

  const zoomTo = (to: number) => setZoom(Math.min(zoomRange.max, Math.max(zoomRange.min, to)))
  const fit = () => zoomTo((width - (small ? 44 : 168) - 60) / Math.max(1, length))

  const keys = useRef<(event: KeyboardEvent) => void>(() => {})
  keys.current = (event) => {
    const target = event.target as HTMLElement
    const command = event.metaKey || event.ctrlKey
    if (command && event.key.toLowerCase() === "z") {
      if (target.closest("input, textarea")) return
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
      return
    }
    if (event.defaultPrevented || command || target.closest(saysNothing)) return
    const act: Record<string, () => void> = {
      " ": () => setPlaying(!playing),
      ArrowLeft: () => seek(frame - (event.shiftKey ? 10 : 1)),
      ArrowRight: () => seek(frame + (event.shiftKey ? 10 : 1)),
      Home: () => seek(0),
      End: () => seek(length),
      s: splitHere,
      n: () => setSnapping(!snapping),
      l: () => setLooping(!looping),
      Z: fit,
      "=": () => zoomTo(zoom * 1.4),
      "+": () => zoomTo(zoom * 1.4),
      "-": () => zoomTo(zoom / 1.4),
      Delete: () => drop(selected),
      Backspace: () => drop(selected),
      Escape: () => setSelected([]),
    }
    if (!Object.hasOwn(act, event.key)) return
    event.preventDefault()
    act[event.key]!()
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event)
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const on = (track: string) => !project.tracks.find(({ id }) => id === track)?.off
  const seen = Math.min(frame, length - 1)
  const under = (track: string) => (on(track) ? project.clips.find((clip) => clip.track === track && seen >= clip.start && seen < end(clip)) : undefined)
  const picture = under("picture")
  const title = under("titles")
  const caption = under("captions")
  const words = useMemo(
    () =>
      speech.words.map((word) => {
        const at = onTimeline(project, "narration", word.from, word.to)
        return { ...word, from: at?.from ?? -1, to: at?.to ?? -1, cut: !at }
      }),
    [project],
  )
  const saying = words.filter((word) => caption?.words?.includes(word.id) && !word.cut)

  const join = on("picture") ? joins.find(({ at }) => Math.abs(frame - at) <= 10 && project.clips.some((clip) => clip.track === "picture" && end(clip) === at) && project.clips.some((clip) => clip.track === "picture" && clip.start === at)) : undefined
  const layers = join
    ? [project.clips.find((clip) => clip.track === "picture" && end(clip) === join.at)!, project.clips.find((clip) => clip.track === "picture" && clip.start === join.at)!]
    : picture ? [picture] : []
  const mix = join ? (frame - join.at + 10) / 20 : 1
  const liveJoins = joins.filter(({ at }) => project.clips.some((clip) => clip.track === "picture" && end(clip) === at) && project.clips.some((clip) => clip.track === "picture" && clip.start === at))

  const loudness = (id: string, track: string) => {
    const clip = under(track)
    const item = clip && byId(clip.media, items)
    if (!playing || !clip || !item?.peaks) return 0
    const peak = item.peaks[Math.floor(((clip.sourceStart + frame - clip.start) / item.length) * item.peaks.length)] ?? 0
    return peak * 10 ** (clip.look.volume / 20) * (id === "voice" ? 0.7 : 0.25)
  }
  const level = 20 * Math.log10(Math.max(0.001, loudness("voice", "voice") + loudness("music", "music")))

  const asked = suggestions.map((suggestion) => {
    const at = onTimeline(project, "narration", suggestion.from, suggestion.to)
    const refused = project.refused.includes(suggestion.id)
    return { ...suggestion, at, state: refused ? ("refused" as const) : at ? ("suggested" as const) : ("kept" as const) }
  })
  const proposals = showRight && right === "assistant" ? asked.filter((one) => one.state === "suggested" && one.at).map((one) => ({ id: one.id, name: one.name, track: "voice", from: one.at!.from, to: one.at!.to })) : []

  const active = lead && lead.id === picture?.id && !join ? lead : null
  const frameBox = active && { x: 0.5 + active.look.x / 100 - active.look.scale / 200, y: 0.5 + active.look.y / 100 - active.look.scale / 200, width: active.look.scale / 100, height: active.look.scale / 100 }

  const leftPanel = (
    <Tabs
      label="Library"
      value={left}
      onChange={setLeft}
      tabs={[
        { value: "media", name: "Media", panel: <LibraryPanel items={items} onAdd={(item) => add(item)} /> },
        { value: "make", name: "Make", panel: <MakePanel takes={takes} onAdd={(item) => add(item)} /> },
        { value: "words", name: "Captions", panel: <CaptionsPanel words={words} playhead={frame} look={project.caption} onLook={(caption) => change("caption style", (now) => ({ ...now, caption }))} onSeek={seek} onCut={(ids) => cutSpeech("cut", speech.words.filter((word) => ids.includes(word.id)))} /> },
      ]}
    />
  )
  const rightPanel = (
    <Tabs
      label="Details"
      value={right}
      onChange={setRight}
      tabs={[
        { value: "adjust", name: "Adjust", panel: <AdjustPanel clip={lead} count={chosen.length} rate={rate} onLook={setLook} onSettled={settle} onName={(name) => lead && change("text", (now) => ({ ...now, clips: now.clips.map((clip) => (clip.id === lead.id ? { ...clip, name } : clip)) }), `${lead.id}:name`)} /> },
        {
          value: "assistant",
          name: "Assistant",
          panel: (
            <AssistantPanel
              edits={asked.map((one) => ({ id: one.id, name: one.name, state: one.state, at: one.at?.from ?? 0, fixed: one.state === "kept" && last !== one.name }))}
              rate={rate}
              current={shown}
              onShow={(id) => {
                const one = asked.find((candidate) => candidate.id === id)
                setShown(id)
                if (one?.at) seek(one.at.from)
              }}
              onKeep={(id) => cutSpeech(suggestions.find((one) => one.id === id)!.name, suggestions.filter((one) => one.id === id))}
              onKeepAll={() => cutSpeech("suggested cuts", suggestions.filter((one) => asked.some(({ id, state }) => id === one.id && state === "suggested")))}
              onRefuse={(id) => change("answer", (now) => ({ ...now, refused: [...now.refused, id] }))}
              onUndo={(id) => (project.refused.includes(id) ? change("answer", (now) => ({ ...now, refused: now.refused.filter((one) => one !== id) })) : undo())}
            />
          ),
        },
      ]}
    />
  )

  return (
    <div ref={box} className="cr-root ed" data-narrow={narrow || undefined} data-small={small || undefined} onPointerUp={(event) => (event.target as HTMLElement).closest(".cr-button") && (document.activeElement as HTMLElement | null)?.closest(".ed .cr-button:not([aria-haspopup])") && (document.activeElement as HTMLElement).blur()}>
      <header className="ed-bar">
        <Menu
          items={[
            { name: "Undo", keys: "⌘Z", icon: <Undo2 />, disabled: !last, onSelect: undo },
            { name: "Redo", keys: "⇧⌘Z", icon: <Redo2 />, disabled: !next, onSelect: redo },
            "divider",
            { name: "Split at playhead", keys: "S", icon: <Scissors />, onSelect: splitHere },
            { name: snapping ? "Turn snapping off" : "Turn snapping on", keys: "N", icon: <Magnet />, onSelect: () => setSnapping(!snapping) },
            { name: "Fit timeline", keys: "⇧Z", icon: <SlidersHorizontal />, onSelect: fit },
            "divider",
            { name: dark ? "Light theme" : "Dark theme", icon: dark ? <Sun /> : <Moon />, onSelect: () => onDark(!dark) },
            { name: "Components", icon: <Shapes />, onSelect: onComponents },
          ]}
        >
          <Button look="bare" icon={<Clapperboard aria-hidden />}>Two days in the dunes</Button>
        </Menu>
        <IconButton name={last ? `Undo ${last}` : "Undo"} keys="⌘Z" disabled={!last} onClick={undo}><Undo2 aria-hidden /></IconButton>
        <IconButton name={next ? `Redo ${next}` : "Redo"} keys="⇧⌘Z" disabled={!next} onClick={redo}><Redo2 aria-hidden /></IconButton>
        <span className="ed-gap" />
        {!small && <Button look="bare" onClick={onComponents}>Components</Button>}
        <IconButton name={showLeft ? "Hide library" : "Show library"} on={showLeft} onClick={() => toggle("left")}><PanelLeft aria-hidden /></IconButton>
        <IconButton name={showRight ? "Hide details" : "Show details"} on={showRight} onClick={() => toggle("right")}><PanelRight aria-hidden /></IconButton>
        <ExportDialog trigger={<Button look="main" aria-label="Export" icon={<Download aria-hidden />}>{small ? null : "Export"}</Button>} length={length / second} />
      </header>
      <div className="ed-top">
        {showLeft && <aside className="ed-panel ed-side" data-side="left" style={{ width: narrow ? undefined : sizes.left }}>{leftPanel}</aside>}
        {showLeft && !narrow && <Divider label="Library width" direction="across" grows={1} size={sizes.left} min={240} max={440} normal={296} onSize={(left) => setSizes((now) => ({ ...now, left }))} />}
        <main className="ed-panel ed-stage">
          <Viewer
            aspect={16 / 9}
            box={frameBox || undefined}
            onBox={(next) => active && setLook({ scale: Math.round(next.width * 1000) / 10, x: Math.round((next.x + next.width / 2 - 0.5) * 1000) / 10, y: Math.round((next.y + next.height / 2 - 0.5) * 1000) / 10 })}
            onSettled={settle}
          >
            {layers.map((clip, i) => {
              const item = byId(clip.media, items)
              return item && <Footage key={clip.id} item={item} time={(clip.sourceStart + frame - clip.start) / second} playing={playing} look={clip.look} opacity={i === 1 ? mix : 1} />
            })}
            {title && <span className="ed-title" style={{ opacity: Math.min(1, (frame - title.start) / 12, (end(title) - frame) / 12) }}>{title.name}</span>}
            {caption && saying.length > 0 && <Caption look={captionLooks.find(({ id }) => id === project.caption)!} words={saying.map(({ text }) => text)} current={saying.findIndex((word, i) => frame < (saying[i + 1]?.from ?? Infinity) && frame >= word.from)} />}
          </Viewer>
          <div className="ed-play">
            <Scrubber
              frame={frame}
              length={length}
              rate={rate}
              onSeek={seek}
              onHold={(holding) => holding && setPlaying(false)}
              peek={(at) => {
                const clip = project.clips.find((one) => one.track === "picture" && at >= one.start && at < end(one))
                const strip = clip?.strip
                if (!clip || !strip) return <span className="ed-peek" />
                const cell = Math.min(strip.frames - 1, Math.floor(((clip.sourceStart + at - clip.start) / strip.length) * strip.frames))
                return <span className="ed-peek" style={{ backgroundImage: `url("${strip.src}")`, backgroundSize: `${strip.frames * 100}% 100%`, backgroundPosition: `${(cell / (strip.frames - 1)) * 100}% 0` }} />
              }}
            />
            <Transport frame={frame} length={length} rate={rate} playing={playing} looping={looping} onPlay={setPlaying} onSeek={seek} onLoop={setLooping} loopKey="L" />
          </div>
        </main>
        {showRight && !narrow && <Divider label="Details width" direction="across" grows={-1} size={sizes.right} min={280} max={440} normal={304} onSize={(right) => setSizes((now) => ({ ...now, right }))} />}
        {showRight && <aside className="ed-panel ed-side" data-side="right" style={{ width: narrow ? undefined : sizes.right }}>{rightPanel}</aside>}
      </div>
      <Divider label="Timeline height" direction="down" grows={-1} size={sizes.down} min={160} max={480} normal={312} onSize={(down) => setSizes((now) => ({ ...now, down }))} />
      <section className="ed-panel ed-down" style={{ height: sizes.down }}>
        <div className="ed-tools">
          <IconButton name="Split" keys="S" onClick={splitHere}><Scissors aria-hidden /></IconButton>
          <IconButton name="Delete" keys="⌫" disabled={!selected.length} onClick={() => drop(selected)}><Trash2 aria-hidden /></IconButton>
          <IconButton name="Snapping" keys="N" on={snapping} onClick={() => setSnapping(!snapping)}><Magnet aria-hidden /></IconButton>
          <span className="ed-gap" />
          <ZoomControl value={zoom} {...zoomRange} onChange={zoomTo} onFit={fit} />
        </div>
        <div className="ed-lanes">
          <Timeline
            revision={project.revision}
            tracks={project.tracks}
            clips={project.clips}
            rate={rate}
            length={length}
            playhead={frame}
            pixelsPerFrame={zoom}
            selected={selected}
            joins={liveJoins}
            proposals={proposals}
            snapping={snapping}
            compact={small}
            onSeek={seek}
            onSelect={setSelected}
            onChange={setClip}
            onDelete={drop}
            onZoom={zoomTo}
            onTrack={(id, set) => change("track", (now) => ({ ...now, tracks: now.tracks.map((track) => (track.id === id ? { ...track, ...set } : track)) }))}
            onDropMedia={(id, at, track) => {
              const item = byId(id, items)
              if (item) add(item, at, track)
            }}
          />
          {!small && <div className="ed-level"><LevelMeter levels={[level, level - 1.5]} peaks={playing ? [Math.min(0, level + 3), Math.min(0, level + 1.5)] : []} /></div>}
        </div>
      </section>
    </div>
  )
}
