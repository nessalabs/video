import { Blend } from "lucide-react"
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react"
import { Menu, type MenuItem } from "../controls/menu.tsx"
import { Clip, type ClipFace } from "./clip.tsx"
import { resting, step, type Drag, type DragEvent } from "./model/clip-drag.ts"
import { end, visible, type ClipSpan, type Grip, type Shape, type TrackShape } from "./model/clips.ts"
import type { Rate } from "./model/time.ts"
import { timecode } from "./model/time.ts"
import { Ruler } from "./ruler.tsx"
import { TrackHeader } from "./track-header.tsx"

export type TimelineClip = ClipSpan & ClipFace
export type TimelineTrack = TrackShape & { name: string; height?: number; off?: boolean }
export type Band = { id: string; from: number; to: number; name: string; on?: boolean }
export type Join = { track: string; at: number; name: string; quiet?: boolean; on?: boolean }
export type Proposal = { id: string; track: string; from: number; to: number; name: string }

export type TimelineProps = {
  revision: number
  tracks: readonly TimelineTrack[]
  clips: readonly TimelineClip[]
  rate: Rate
  length: number
  playhead: number
  pixelsPerFrame: number
  selected?: readonly string[]
  joins?: readonly Join[]
  proposals?: readonly Proposal[]
  onSeek?: (frame: number) => void
  onSelect?: (ids: readonly string[]) => void
  onChange?: (clip: ClipSpan) => void
  onDelete?: (ids: readonly string[]) => void
  onTrack?: (id: string, change: { off?: boolean; locked?: boolean }) => void
  onJoin?: (join: Join) => void
  onZoom?: (pixelsPerFrame: number) => void
  onDropMedia?: (id: string, frame: number, track: string) => void
  onOpen?: (id: string) => void
  bands?: readonly (readonly Band[])[]
  onBand?: (id: string) => void
  menuFor?: (id: string) => readonly MenuItem[]
  snapping?: boolean
  compact?: boolean
  playing?: boolean
}

export const mediaDrag = "application/x-video-media"

const timeHeight = 28
const bandHeight = 24
const gap = 2
const heights = { picture: 64, voice: 48, music: 48, words: 28 } as const
const snapPixels = 8
export const timelineTail = 64

export function timelineFit(room: number, length: number, compact = false): number {
  return (room - (compact ? 44 : 168) - timelineTail) / Math.max(1, length)
}

export function timelineHeight(tracks: readonly TimelineTrack[], bands = 0): number {
  return tracks.reduce((total, track) => total + (track.height ?? heights[track.kind]) + gap, timeHeight + bands * bandHeight)
}

export function Timeline(props: TimelineProps) {
  const { revision, tracks, clips, rate, length, playhead, pixelsPerFrame, selected = [], joins = [], proposals = [], onSeek, onSelect, onChange, onDelete, onTrack, onJoin, onZoom, onDropMedia, onOpen, bands = [], onBand, menuFor, snapping = true, compact, playing } = props
  const headerWidth = compact ? 44 : 168
  const rulerHeight = timeHeight + bands.length * bandHeight
  const scroller = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ left: 0, width: 1200 })
  const [drag, setDrag] = useState<Drag>(resting)
  const dragNow = useRef<Drag>(resting)
  const pointer = useRef<{ x: number; scroll: number; moving: boolean } | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [landing, setLanding] = useState<{ frame: number; track: string } | null>(null)
  const zoomAt = useRef<{ frame: number; x: number } | null>(null)
  const shape = useMemo<Shape<TimelineClip>>(() => ({ revision, tracks, clips }), [revision, tracks, clips])

  const rows = useMemo(() => {
    let top = rulerHeight
    return tracks.map((track) => {
      const height = track.height ?? heights[track.kind]
      const row = { track, top, height }
      top += height + gap
      return row
    })
  }, [tracks, rulerHeight])

  const send = useCallback(
    (event: DragEvent) => {
      const next = step(dragNow.current, event, shape)
      dragNow.current = next.drag
      setDrag(next.drag)
      if (next.commit) onChange?.(next.commit)
    },
    [shape, onChange],
  )

  useEffect(() => send({ type: "changed" }), [send])

  const holding = drag.phase !== "resting"
  useEffect(() => {
    if (!holding) return
    const onKey = (event: globalThis.KeyboardEvent) => event.key === "Escape" && send({ type: "cancel" })
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [holding, send])

  const measure = useCallback(() => {
    const box = scroller.current
    if (box) setView({ left: box.scrollLeft, width: box.clientWidth - headerWidth })
  }, [headerWidth])

  useLayoutEffect(() => {
    const box = scroller.current
    if (!box) return
    measure()
    const watcher = new ResizeObserver(measure)
    watcher.observe(box)
    return () => watcher.disconnect()
  }, [measure])

  useLayoutEffect(() => {
    const box = scroller.current
    const anchor = zoomAt.current
    if (!box || !anchor) return
    box.scrollLeft = anchor.frame * pixelsPerFrame - anchor.x
    zoomAt.current = null
  }, [pixelsPerFrame])

  const following = useRef(true)
  useLayoutEffect(() => {
    following.current = true
  }, [playing])

  useEffect(() => {
    const box = scroller.current
    if (!box) return
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        event.stopPropagation()
        following.current = false
        if (event.deltaX || event.shiftKey || box.scrollHeight > box.clientHeight) return
        const before = box.scrollLeft
        box.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : 1)
        if (box.scrollLeft !== before) event.preventDefault()
        return
      }
      event.preventDefault()
      if (!onZoom) return
      const x = event.clientX - box.getBoundingClientRect().left - headerWidth
      zoomAt.current = { frame: (box.scrollLeft + x) / pixelsPerFrame, x }
      onZoom(pixelsPerFrame * Math.exp(-event.deltaY * 0.01))
    }
    box.addEventListener("wheel", onWheel, { passive: false })
    return () => box.removeEventListener("wheel", onWheel)
  }, [onZoom, pixelsPerFrame, headerWidth])

  const scrubbing = useRef(false)
  const show = useCallback((from: number, to: number) => {
    const box = scroller.current
    if (!box) return
    const room = box.clientWidth - headerWidth
    if (from >= box.scrollLeft && Math.min(to, from + room) <= box.scrollLeft + room) return
    box.scrollLeft = Math.max(0, from - Math.min(room * 0.1, 80))
  }, [headerWidth])
  const lastPlayhead = useRef(playhead)
  useLayoutEffect(() => {
    if (lastPlayhead.current === playhead) return
    lastPlayhead.current = playhead
    const at = playhead * pixelsPerFrame
    const box = scroller.current
    if (playing && box && at >= box.scrollLeft && at <= box.scrollLeft + box.clientWidth - headerWidth) following.current = true
    if (!scrubbing.current && (!playing || following.current)) show(at, at)
  }, [playhead, pixelsPerFrame, show, playing, headerWidth])
  const only = selected.length === 1 ? clips.find((clip) => clip.id === selected[0]) : undefined
  const lastShown = useRef(only?.id)
  useLayoutEffect(() => {
    if (lastShown.current === only?.id) return
    lastShown.current = only?.id
    if (!only || pointer.current) return
    const [left, right] = [only.start * pixelsPerFrame, end(only) * pixelsPerFrame]
    const box = scroller.current
    if (box && right > box.scrollLeft && left < box.scrollLeft + box.clientWidth - headerWidth) return
    show(left, right)
  }, [only, pixelsPerFrame, headerWidth, show])

  const frameAt = (clientX: number) => {
    const box = scroller.current!
    return Math.min(length, Math.max(0, Math.round((clientX - box.getBoundingClientRect().left - headerWidth + box.scrollLeft) / pixelsPerFrame)))
  }

  const trackAt = (clientY: number) => {
    const box = scroller.current!
    const y = clientY - box.getBoundingClientRect().top + box.scrollTop
    return (rows.find((row) => y < row.top + row.height + gap) ?? rows.at(-1))?.track.id ?? ""
  }

  const snapTo = (id: string) => [0, playhead, ...clips.filter((clip) => clip.id !== id).flatMap((clip) => [clip.start, end(clip)])]

  const grip = (clip: TimelineClip) => (side: Grip, event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return
    onSelect?.(event.shiftKey ? (selected.includes(clip.id) ? selected.filter((id) => id !== clip.id) : [...selected, clip.id]) : [clip.id])
    if (!onChange) return
    scroller.current!.setPointerCapture(event.pointerId)
    pointer.current = { x: event.clientX, scroll: scroller.current!.scrollLeft, moving: false }
    send({ type: "press", id: clip.id, grip: side })
  }

  const move = (event: PointerEvent<HTMLElement>) => {
    const from = pointer.current
    const held = dragNow.current
    if (!from || held.phase === "resting") return
    const pixels = event.clientX - from.x + scroller.current!.scrollLeft - from.scroll
    const track = trackAt(event.clientY)
    if (!from.moving && Math.abs(pixels) < 3 && track === held.clip.track) return
    from.moving = true
    const box = scroller.current!
    const edges = box.getBoundingClientRect()
    if (event.clientX > edges.right - 24) box.scrollLeft += 16
    else if (event.clientX < edges.left + headerWidth + 24 && event.clientX < from.x) box.scrollLeft -= 16
    send({ type: "move", by: Math.round(pixels / pixelsPerFrame), track, snapTo: event.altKey === snapping ? [] : snapTo(held.clip.id), reach: Math.round(snapPixels / pixelsPerFrame) })
  }

  const finish = (type: "release" | "cancel") => () => {
    pointer.current = null
    send({ type })
  }

  const onClipKey = (clip: TimelineClip) => (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault()
      onDelete?.(selected.includes(clip.id) ? selected : [clip.id])
    }
    const by = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0
    if (!by || !onChange) return
    event.preventDefault()
    event.stopPropagation()
    send({ type: "press", id: clip.id, grip: "body" })
    send({ type: "move", by: by * (event.shiftKey ? 10 : 1), track: clip.track, snapTo: [], reach: 0 })
    send({ type: "release" })
  }

  const scrub = (event: PointerEvent<HTMLElement>) => {
    if (event.type === "pointerdown") {
      if (event.button !== 0) return
      event.preventDefault()
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.focus({ preventScroll: true })
      scrubbing.current = true
    }
    setHover(frameAt(event.clientX))
    if (event.currentTarget.hasPointerCapture(event.pointerId)) onSeek?.(frameAt(event.clientX))
  }

  const onRulerKey = (event: KeyboardEvent<HTMLElement>) => {
    const by = event.shiftKey ? 10 : 1
    const to = { ArrowLeft: playhead - by, ArrowRight: playhead + by, Home: 0, End: length } as Record<string, number>
    if (!Object.hasOwn(to, event.key)) return
    event.preventDefault()
    event.stopPropagation()
    onSeek?.(Math.min(length, Math.max(0, to[event.key]!)))
  }

  const from = view.left / pixelsPerFrame
  const to = (view.left + view.width) / pixelsPerFrame
  const width = Math.max(Math.floor(length * pixelsPerFrame + timelineTail), view.width)
  const height = timelineHeight(tracks, bands.length)
  const preview = drag.phase === "dragging" ? drag.preview : null
  const rowOf = (track: string) => rows.find((row) => row.track.id === track)

  return (
    <div
      ref={scroller}
      className="cr-timeline"
      role="group"
      aria-label="Timeline"
      data-dragging={drag.phase === "dragging" ? drag.grip : undefined}
      onScroll={measure}
      onDragOver={(event) => {
        if (!onDropMedia || !event.dataTransfer.types.includes(mediaDrag)) return
        event.preventDefault()
        event.dataTransfer.dropEffect = "copy"
        setLanding({ frame: frameAt(event.clientX), track: trackAt(event.clientY) })
      }}
      onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as Node | null) && setLanding(null)}
      onDrop={(event) => {
        const id = event.dataTransfer.getData(mediaDrag)
        setLanding(null)
        if (!id) return
        event.preventDefault()
        onDropMedia?.(id, frameAt(event.clientX), trackAt(event.clientY))
      }}
      onPointerMove={move}
      onPointerUp={finish("release")}
      onPointerCancel={finish("cancel")}
      onPointerDown={(event) => event.target === event.currentTarget && onSelect?.([])}
    >
      <div className="cr-timeline-inner" style={{ width: width + headerWidth, height }}>
        <div className="cr-track-headers" style={{ width: headerWidth }}>
          <div style={{ height: rulerHeight }} />
          {rows.map(({ track, height }) => (
            <TrackHeader key={track.id} compact={compact} name={track.name} kind={track.kind} height={height} off={track.off} locked={track.locked} onOff={onTrack && ((off) => onTrack(track.id, { off }))} onLock={onTrack && ((locked) => onTrack(track.id, { locked }))} />
          ))}
        </div>
        <div className="cr-lanes" style={{ left: headerWidth, width }}>
          <div className="cr-ruler-row" role="slider" aria-label="Playhead" aria-valuemin={0} aria-valuemax={length} aria-valuenow={playhead} aria-valuetext={timecode(playhead, rate)} tabIndex={0} onPointerDown={scrub} onPointerMove={scrub} onPointerLeave={() => setHover(null)} onLostPointerCapture={() => (scrubbing.current = false)} onKeyDown={onRulerKey} style={{ height: timeHeight }}>
            {hover !== null && <span className="cr-hover-time small" aria-hidden style={{ transform: `translateX(${hover * pixelsPerFrame}px) translateX(-50%)` }}>{timecode(hover, rate)}</span>}
            <Ruler rate={rate} pixelsPerFrame={pixelsPerFrame} from={from} to={to} />
          </div>
          {bands.map((row, i) => (
            <div key={i} className="cr-bands small" style={{ top: timeHeight + i * bandHeight, height: bandHeight }}>
              {row.map((band) => (
                <button key={band.id} type="button" className="cr-band" aria-pressed={!!band.on} title={band.name} style={{ left: band.from * pixelsPerFrame, width: (band.to - band.from) * pixelsPerFrame }} onClick={() => onBand?.(band.id)} onDoubleClick={() => onOpen?.(band.id)}>
                  <span>{band.name}</span>
                </button>
              ))}
            </div>
          ))}
          {rows.map(({ track, top, height }) => <div key={track.id} className="cr-lane" data-locked={track.locked || undefined} style={{ top, height }} onPointerDown={() => onSelect?.([])} />)}
          {visible(clips, from, to, preview?.id).map((clip) => {
            const lifted = preview?.id === clip.id
            const shown = lifted ? { ...clip, ...preview } : clip
            const row = rowOf(shown.track)
            if (!row) return null
            const left = shown.start * pixelsPerFrame
            const items = menuFor?.(clip.id) ?? []
            const face = (
              <Clip
                {...shown}
                kind={row.track.kind}
                height={row.height}
                pixelsPerFrame={pixelsPerFrame}
                selected={selected.includes(clip.id)}
                lifted={lifted}
                muted={row.track.off}
                window={[view.left - left, view.left + view.width - left]}
                onGrip={grip(clip)}
                onKeyDown={onClipKey(clip)}
                style={{ width: "100%" }}
              />
            )
            return (
              <div key={clip.id} className="cr-clip-place" style={{ left, top: row.top, width: Math.max(2, shown.length * pixelsPerFrame) }} data-lifted={lifted || undefined} onDoubleClick={() => onOpen?.(clip.id)}>
                {items.length ? <Menu on="right-click" items={items}><div>{face}</div></Menu> : face}
              </div>
            )
          })}
          {joins.map((join) => {
            const row = rowOf(join.track)
            return row && <button key={`${join.track}-${join.at}`} type="button" className="cr-join" aria-label={join.name} aria-pressed={join.on} data-quiet={join.quiet || undefined} title={join.name} style={{ left: join.at * pixelsPerFrame, top: row.top + row.height / 2 + 9 }} onClick={() => onJoin?.(join)}><Blend aria-hidden /></button>
          })}
          {proposals.map((proposal) => {
            const row = rowOf(proposal.track)
            return row && <div key={proposal.id} className="cr-proposal" role="img" aria-label={proposal.name} style={{ left: proposal.from * pixelsPerFrame, width: Math.max(4, (proposal.to - proposal.from) * pixelsPerFrame), top: row.top, height: row.height }} />
          })}
          {hover !== null && <div className="cr-hover-line" aria-hidden style={{ transform: `translateX(${hover * pixelsPerFrame}px)` }} />}
          {landing && rowOf(landing.track) && <div className="cr-landing" aria-hidden style={{ left: landing.frame * pixelsPerFrame, top: rowOf(landing.track)!.top, height: rowOf(landing.track)!.height }} />}
          {drag.phase === "dragging" && drag.snappedTo !== null && <div className="cr-snap" style={{ transform: `translateX(${drag.snappedTo * pixelsPerFrame}px)` }} />}
          <div className="cr-playhead" aria-hidden style={{ transform: `translateX(${playhead * pixelsPerFrame}px)` }} />
        </div>
      </div>
    </div>
  )
}
