export type Wanted = { sides: boolean; sections: boolean; agent: boolean; latest: "sides" | "agent" }
export type Shown = { sides: boolean; sections: boolean; agent: boolean; alone: boolean }

export const widths = { sides: 184, sections: 176, agent: 320, gap: 8, page: 400 }

const none: Shown = { sides: false, sections: false, agent: false, alone: false }

export function pageWidth(room: number, { sides, sections, agent }: Shown): number {
  return room - (sides ? widths.sides + widths.gap : 0) - (sections ? widths.sections : 0) - (agent ? widths.agent + widths.gap : 0)
}

export function arrange(room: number, { sides, sections, agent, latest }: Wanted): Shown {
  if (!sides && !agent) return none
  const both = { ...none, sides, agent }
  const last = sides && agent ? { ...none, [latest]: true } : both
  const second = (shown: Shown) => ({ ...shown, sections: sections && shown.sides })
  return [second(both), both, second(last), last].find((shown) => pageWidth(room, shown) >= widths.page) ?? { ...last, alone: true }
}
