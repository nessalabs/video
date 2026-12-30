export type Tuck = { tucked: boolean; needed: boolean; focused: boolean; waits: boolean; from: number }
export type TuckEvent =
  | { type: "scrolled"; top: number }
  | { type: "moved"; top: number }
  | { type: "needed"; on: boolean }
  | { type: "focused"; on: boolean }
  | { type: "idle" }
  | { type: "opened" }

export const travel = 24

export const untucked: Tuck = { tucked: false, needed: false, focused: false, waits: false, from: 0 }

export function step(now: Tuck, event: TuckEvent): Tuck {
  switch (event.type) {
    case "scrolled": {
      const by = event.top - now.from
      return Math.abs(by) < travel ? now : { ...now, from: event.top, tucked: !now.needed && (by > 0 || (now.waits && now.tucked)) }
    }
    case "moved":
      return { ...now, from: event.top }
    case "needed":
      return { ...now, needed: event.on, tucked: now.tucked && !event.on }
    case "focused":
      return { ...now, focused: event.on }
    case "idle":
      return now.needed || now.focused ? now : { ...now, tucked: true }
    case "opened":
      return { ...now, tucked: false }
  }
}
