import { Plus, X } from "lucide-react"
import { useContext, useMemo, useState } from "react"
import { Button, IconButton, MentionBox, RowList, Select, Slider } from "../../src/index.ts"
import { dress } from "./agent.ts"
import { shapeLook } from "./drafting.ts"
import { Around, listed } from "./people.tsx"
import { Writing } from "./script-place.tsx"
import { editCharacter, episodeOf, firstName, inEpisode, label, newId, numberOf, scenesWith, type Character, type Episode, type Show } from "./show.ts"
import { Portrait } from "./stage-view.tsx"
import type { useShow } from "./store.ts"
import { looksIn, wearOf } from "./wearing.ts"

export function CharacterRows({ show, episodes, role = "all" }: { show: Show; episodes?: readonly Episode[]; role?: string }) {
  const { go } = useContext(Around)
  const inHere = episodes && new Set(episodes.flatMap(inEpisode))
  const rows = show.characters.filter((one) => (!inHere || inHere.has(one.id)) && (role === "all" || one.role === role))
  if (!rows.length) return <p className="st-quiet">Nobody is in a scene here yet.</p>
  return (
    <RowList
      label="Characters"
      columns={["Name", "Role", "Scenes", "Storyline"]}
      onOpen={(id, inNewTab) => go("character", { open: id, inNewTab })}
      rows={rows.map((one) => ({
        id: one.id,
        name: one.name,
        values: [one.role, scenesWith(show, one.id).filter(({ episode }) => !episodes || episodes.includes(episode)).length, one.storylineFix ? <button key="fix" type="button" className="st-link" onClick={() => go("script", { episode: one.storylineFix! })}>{one.storyline}</button> : one.storyline],
      }))}
    />
  )
}

export function CharactersPlace({ show, episodes }: { show: Show; episodes?: readonly Episode[] }) {
  const { go } = useContext(Around)
  const [role, setRole] = useState("all")
  return (
    <article className="st-page">
      <div className="st-list-head">
        <h1 className="title">Characters</h1>
        <Select look="bare" label="Role" value={role} options={[{ value: "all", name: "Main and side" }, { value: "Main", name: "Main" }, { value: "Side", name: "Side" }]} onChange={setRole} />
        <span className="st-gap" />
        <Button icon={<Plus aria-hidden />} onClick={() => go("create")}>New</Button>
      </div>
      <CharacterRows show={show} episodes={episodes} role={role} />
    </article>
  )
}

export function CharacterPlace({ store, one, section }: { store: ReturnType<typeof useShow>; one: Character; section: string }) {
  const { show, change, settle } = store
  const { go } = useContext(Around)
  const [said, setSaid] = useState("")
  const seen = useMemo(() => looksIn(show, one.id), [show, one.id])
  const set = (name: string, edit: (now: Character) => Character, together: string | null = `${one.id}:${name}`) => change(name, (all) => editCharacter(all, one.id, edit), together ?? undefined)
  const write = (key: "what" | "wants" | "past" | "grows", name: string) => (
    <>
      <h2 className="heading">{name}</h2>
      <Writing label={name} value={one[key]} onChange={(event) => set(name.toLowerCase(), (now) => ({ ...now, [key]: event.target.value }))} onBlur={settle} />
    </>
  )
  const where = (episode: string) => {
    const found = episodeOf(show, episode)
    return found ? `${numberOf(show, episode)}  ${found.title}` : ""
  }
  const progress = (
    <section className="st-progress">
      <h2 className="heading">Progress</h2>
      <ol>
        {one.beats.map((beat, i) => (
          <li key={beat.episode}>
            <button type="button" className="st-link" onClick={() => go("script", { episode: beat.episode })}>{where(beat.episode)}</button>
            <Writing label={`Progress in ${where(beat.episode)}`} value={beat.text} onChange={(event) => set("progress", (now) => ({ ...now, beats: now.beats.map((all, k) => (k === i ? { ...all, text: event.target.value } : all)) }))} onBlur={settle} />
          </li>
        ))}
      </ol>
      {!one.beats.length && <p className="st-quiet">{firstName(one)} is not in a scene yet.</p>}
      {one.storylineFix && <Button className="st-fix" onClick={() => go("script", { episode: one.storylineFix! })}>{one.storyline}. Open episode {numberOf(show, one.storylineFix)}</Button>}
    </section>
  )
  const addLook = (text: string) => {
    const base = show.look[one.id]!
    const { wear } = shapeLook({ ...base, wear: { ...base.wear, extras: [] } }, text)
    const outfit = { id: newId("outfit"), name: text.replace(/^./, (letter) => letter.toUpperCase()), from: one.outfits[0]?.from ?? "e1", wear }
    set("new look", (now) => ({ ...now, outfits: [...now.outfits, outfit] }), null)
    setSaid("")
  }
  const addTrait = (text: string) => {
    set("trait", (now) => ({ ...now, traits: [...now.traits, { name: text, amount: 50, by: "You" }] }), null)
    setSaid("")
  }
  return (
    <article className="st-page">
      <header className="st-title st-list-head">
        <h1 className="title">{one.name}</h1>
        <Select look="bare" label="Role" value={one.role} options={[{ value: "Main", name: "Main" }, { value: "Side", name: "Side" }]} onChange={(role) => set("role", (now) => ({ ...now, role: role as Character["role"] }))} />
      </header>
      {section === "overview" && (
        <div className="st-who-page">
          <div className="st-full"><Portrait who={one.id} show={show} tall /></div>
          <div>
            <section className="st-facts">{write("what", "Who")}{write("wants", "Wants")}</section>
            {progress}
          </div>
        </div>
      )}
      {section === "story" && <><section className="st-facts">{write("past", "Life story")}{write("wants", "Wants")}{write("grows", "Growth")}</section>{progress}</>}
      {section === "traits" && (
        <section className="st-traits">
          {one.traits.map((trait, i) => (
            <div key={i} className="st-trait">
              <Writing label={`Trait ${i + 1}`} value={trait.name} onChange={(event) => set("trait", (now) => ({ ...now, traits: now.traits.map((all, k) => (k === i ? { ...all, name: event.target.value, by: "You" } : all)) }))} onBlur={settle} />
              <Slider label={trait.name} value={trait.amount} onChange={(amount) => set("trait", (now) => ({ ...now, traits: now.traits.map((all, k) => (k === i ? { ...all, amount } : all)) }))} onSettled={settle} />
              <span className="st-quiet small">{trait.by}</span>
              <IconButton name="Remove trait" onClick={() => set("trait", (now) => ({ ...now, traits: now.traits.filter((_, k) => k !== i) }), null)}><X aria-hidden /></IconButton>
            </div>
          ))}
          <MentionBox label="New trait" placeholder={`Something ${firstName(one)} does`} value={said} onChange={setSaid} onSend={addTrait} people={listed(show)} />
        </section>
      )}
      {section === "looks" && (
        <section className="st-looks">
          <div className="st-outfits">
            {one.outfits.map((outfit) => (
              <figure key={outfit.id}>
                <Portrait who={one.id} show={show} wear={wearOf(show, one.id, outfit.wear)} />
                <figcaption><span>{outfit.name}</span><span className="st-quiet small">From {numberOf(show, outfit.from)}</span></figcaption>
              </figure>
            ))}
          </div>
          <MentionBox label="New look" placeholder={`Describe what ${firstName(one)} wears`} value={said} onChange={setSaid} onSend={addLook} people={[]} />
        </section>
      )}
      {section === "scenes" && (
        <RowList
          label={`Scenes with ${one.name}`}
          columns={["Scene", "Episode", "Lines"]}
          rows={scenesWith(show, one.id).map(({ episode, scene, number }) => ({ id: scene.id, name: `${number}  ${scene.name}`, values: [where(episode.id), scene.shots.filter(({ line }) => line?.who === one.id).length || "None"] }))}
          onOpen={(id, inNewTab) => go("edit", { episode: scenesWith(show, one.id).find(({ scene }) => scene.id === id)!.episode.id, scene: id, inNewTab })}
        />
      )}
      {section === "consistency" && (
        <div className="st-same">
          {seen.map(({ episode, scene, number, wear, name, odd }) => (
            <div key={scene.id} className="st-same-row">
              <Portrait who={one.id} show={show} wear={wearOf(show, one.id, wear)} close />
              <span>
                <button type="button" className="st-link" onClick={() => go("edit", { episode: episode.id, scene: scene.id })}>{number}  {scene.name}</button>
                <span className="st-quiet">{where(episode.id)}</span>
              </span>
              <span>{name}</span>
              {odd.length ? (
                <span className="st-odd">
                  {odd.map((shot) => <button key={shot.shot} type="button" className="st-link st-problem" onClick={() => go("edit", { episode: episode.id, scene: scene.id, shot: shot.shot })}>{shot.name} in {label(number - 1, shot.index)}</button>)}
                  <Button onClick={() => change("clothes", (all) => dress(all, odd.map(({ shot }) => shot), one.id, wearOf(all, one.id, wear)))}>Match the rest</Button>
                </span>
              ) : <span className="st-quiet">Same in every shot</span>}
            </div>
          ))}
          {!seen.length && <p className="st-quiet">{firstName(one)} is not in a scene yet.</p>}
        </div>
      )}
    </article>
  )
}
