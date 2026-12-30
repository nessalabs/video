export type Written = { readonly lines: readonly string[]; readonly at: number; readonly caret: number }
export type LinesEvent =
  | { type: "typed"; text: string; caret: number }
  | { type: "split"; from: number; to: number }
  | { type: "joined" }
  | { type: "pasted"; from: number; to: number; text: string }
  | { type: "moved"; by: 1 | -1 }
  | { type: "added" }

export const written = (lines: readonly string[]): Written => ({ lines: lines.length ? lines : [""], at: 0, caret: 0 })
export const kept = ({ lines }: Written): readonly string[] => (lines.length === 1 && !lines[0] ? [] : lines)

export function step({ lines, at, caret }: Written, event: LinesEvent): Written {
  const now = lines[at]!
  const put = (some: readonly string[], line: number, place: number): Written => ({ lines: [...lines.slice(0, at), ...some, ...lines.slice(at + 1)], at: line, caret: place })
  switch (event.type) {
    case "typed":
      return put([event.text], at, event.caret)
    case "split":
      return put([now.slice(0, event.from), now.slice(event.to)], at + 1, 0)
    case "joined": {
      if (at > 0) return { lines: [...lines.slice(0, at - 1), lines[at - 1]! + now, ...lines.slice(at + 1)], at: at - 1, caret: lines[at - 1]!.length }
      return now || lines.length < 2 ? { lines, at, caret } : { lines: lines.slice(1), at: 0, caret: 0 }
    }
    case "pasted": {
      const some = event.text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      if (!some.length) return { lines, at, caret }
      const last = some.length - 1
      const whole = some.map((line, i) => (i ? "" : now.slice(0, event.from)) + line + (i === last ? now.slice(event.to) : ""))
      return put(whole, at + last, whole[last]!.length - (now.length - event.to))
    }
    case "moved": {
      const to = at + event.by
      if (to < 0 || to >= lines.length) return { lines, at, caret }
      const next = [...lines]
      ;[next[at], next[to]] = [next[to]!, now]
      return { lines: next, at: to, caret }
    }
    case "added": {
      const last = lines.length - 1
      return lines[last] ? { lines: [...lines, ""], at: last + 1, caret: 0 } : { lines, at: last, caret: 0 }
    }
  }
}
