import type { Block } from "./page.ts"

export type Option = readonly Block[]
export type Ask = { readonly turn: number; readonly question: string; readonly options: readonly Option[] | null }
export type Asks = { readonly turn: number; readonly by: { readonly [id: string]: Ask } }
export type AskEvent =
  | { type: "ask"; id: string; question: string }
  | { type: "answer"; id: string; turn: number; options: readonly Option[] }
  | { type: "forget"; id: string }

export const noAsks: Asks = { turn: 0, by: {} }
const askOf = ({ by }: Asks, id: string) => (Object.hasOwn(by, id) ? by[id] : undefined)

export function step(now: Asks, event: AskEvent): Asks {
  const one = askOf(now, event.id)
  switch (event.type) {
    case "ask": {
      const question = event.question.trim()
      if (!question || (one && !one.options && one.question === question)) return now
      const turn = now.turn + 1
      return { turn, by: { ...now.by, [event.id]: { turn, question, options: null } } }
    }
    case "answer":
      return one && one.turn === event.turn && !one.options ? { ...now, by: { ...now.by, [event.id]: { ...one, options: event.options } } } : now
    case "forget": {
      if (!one) return now
      const { [event.id]: _, ...by } = now.by
      return { ...now, by }
    }
  }
}

export type Showing = { phase: "writing" } | { phase: "thinking" } | { phase: "offered"; options: readonly Option[] }
export function showing(now: Asks, id: string | null, text: string): Showing {
  const one = id === null ? undefined : askOf(now, id)
  if (!one || one.question !== text.trim()) return { phase: "writing" }
  return one.options ? { phase: "offered", options: one.options } : { phase: "thinking" }
}
