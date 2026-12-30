import { useState, type KeyboardEvent } from "react"

export type Word = { id: string; text: string; from: number; to: number; cut?: boolean; filler?: boolean }
export type Speech = { id: string; speaker: string; words: readonly Word[] }

export type TranscriptProps = { speech: readonly Speech[]; playhead: number; onSeek: (frame: number) => void; onCut: (ids: readonly string[], cut: boolean) => void; onPick?: (ids: readonly string[]) => void }

export function between(words: readonly Word[], a: string, b: string): string[] {
  const [i, j] = [a, b].map((id) => words.findIndex((word) => word.id === id)).sort((x, y) => x - y) as [number, number]
  return i < 0 ? [] : words.slice(i, j + 1).map((word) => word.id)
}

export function Transcript({ speech, playhead, onSeek, onCut, onPick }: TranscriptProps) {
  const [picked, mark] = useState<{ from: string; to: string } | null>(null)
  const words = speech.flatMap((part) => part.words)
  const setPicked = (next: typeof picked) => {
    mark(next)
    onPick?.(next ? between(words, next.from, next.to) : [])
  }
  const chosen = picked ? between(words, picked.from, picked.to) : []
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") setPicked(null)
    if ((event.key !== "Delete" && event.key !== "Backspace") || !chosen.length) return
    event.preventDefault()
    onCut(chosen, !words.filter((word) => chosen.includes(word.id)).every((word) => word.cut))
  }
  const onStep = (id: string) => (event: KeyboardEvent<HTMLElement>) => {
    const by = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0
    const next = words[words.findIndex((word) => word.id === id) + by]
    if (!by || !next) return
    event.preventDefault()
    setPicked({ from: event.shiftKey && picked ? picked.from : next.id, to: next.id })
    event.currentTarget.closest(".cr-transcript")?.querySelector<HTMLElement>(`[data-word="${CSS.escape(next.id)}"]`)?.focus()
  }
  const tabStop = picked?.to ?? words[0]?.id
  return (
    <div className="cr-transcript" role="group" aria-label="Transcript" onKeyDown={onKeyDown}>
      {speech.map((part) => (
        <section key={part.id} aria-label={part.speaker}>
          <h3 className="label">{part.speaker}</h3>
          <p>
            {part.words.map((word) => (
              <button
                key={word.id}
                type="button"
                data-word={word.id}
                tabIndex={word.id === tabStop ? 0 : -1}
                data-cut={word.cut || undefined}
                data-filler={word.filler || undefined}
                data-now={(!word.cut && playhead >= word.from && playhead < word.to) || undefined}
                aria-pressed={chosen.includes(word.id)}
                aria-label={word.cut ? `${word.text}, cut` : undefined}
                onPointerDown={(event) => {
                  event.currentTarget.releasePointerCapture(event.pointerId)
                  setPicked({ from: event.shiftKey && picked ? picked.from : word.id, to: word.id })
                }}
                onPointerEnter={(event) => event.buttons === 1 && picked && setPicked({ from: picked.from, to: word.id })}
                onClick={(event) => !event.shiftKey && onSeek(word.from)}
                onKeyDown={onStep(word.id)}
              >
                {word.text}{" "}
              </button>
            ))}
          </p>
        </section>
      ))}
    </div>
  )
}
