import type { Wear } from "../stage/types.ts"
import { characterOf, scenesWith, type Character, type Show } from "./show.ts"

const keyOf = ({ top, topColour, extras }: Wear) => JSON.stringify([top, topColour, [...extras].sort()])

export const wearOf = (show: Show, who: string, wear: Partial<Wear> | undefined): Wear => ({ ...show.look[who]!.wear, ...wear })
export const outfitName = (show: Show, one: Character, wear: Partial<Wear> | undefined) => {
  const key = keyOf(wearOf(show, one.id, wear))
  return one.outfits.find((outfit) => keyOf(wearOf(show, one.id, outfit.wear)) === key)?.name ?? "Something new"
}

export type Looked = ReturnType<typeof scenesWith>[number] & { wear: Partial<Wear> | undefined; name: string; odd: { shot: string; index: number; name: string }[] }

export function looksIn(show: Show, who: string): Looked[] {
  const one = characterOf(show, who)!
  return scenesWith(show, who).flatMap((where) => {
    const seen = where.scene.shots.flatMap((shot, index) => shot.picture.people.filter((standing) => standing.who === who).map(({ wear }) => ({ shot: shot.id, index, wear, key: keyOf(wearOf(show, who, wear)), name: outfitName(show, one, wear) })))
    if (!seen.length) return []
    const count = (key: string) => seen.filter((other) => other.key === key).length
    const usual = seen.reduce((best, next) => (count(next.key) > count(best.key) ? next : best))
    return [{ ...where, wear: usual.wear, name: usual.name, odd: seen.filter(({ key }) => key !== usual.key).map(({ shot, index, name }) => ({ shot, index, name })) }]
  })
}
