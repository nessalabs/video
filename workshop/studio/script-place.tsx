import { useContext, useEffect, useRef, useState, type TextareaHTMLAttributes } from "react"
import { Button, FloatingBox, MentionBox, Pacing, Select } from "../../src/index.ts"
import { setShot } from "./clips.ts"
import { draftScenes } from "./drafting.ts"
import { sceneSays } from "./finish.tsx"
import { Around, listed, Person } from "./people.tsx"
import { characterOf, editEpisode, editScene, firstName, inEpisode, inScene, label, lengthOf, numberOf, second, type Episode } from "./show.ts"
import type { useShow } from "./store.ts"

export const Writing = ({ label, className = "", ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) => <textarea className={`st-writing ${className}`} aria-label={label} rows={1} spellCheck={false} {...rest} />

export function ScriptPlace({ store, episode, tucked, onTuck }: { store: ReturnType<typeof useShow>; episode: Episode; tucked: boolean; onTuck: (tucked: boolean) => void }) {
  const { show, change, settle } = store
  const { go } = useContext(Around)
  const [only, setOnly] = useState("everyone")
  const [draft, setDraft] = useState("")
  const page = useRef<HTMLDivElement>(null)
  const cast = inEpisode(episode)
  const wanted = cast.includes(only) ? only : null
  const set = (name: string, edit: (now: Episode) => Episode) => change(name, (all) => editEpisode(all, episode.id, edit), `${episode.id}:${name}`)
  const shown = episode.scenes.map((scene, i) => ({ scene, i })).filter(({ scene }) => !wanted || inScene(scene).includes(wanted))
  const send = (text: string) => {
    change("draft", (all) => editEpisode(all, episode.id, (now) => ({ ...now, scenes: [...now.scenes, ...draftScenes(show, text)] })))
    setDraft("")
    setOnly("everyone")
    added.current = true
  }
  const added = useRef(false)
  const last = episode.scenes[episode.scenes.length - 1]?.id
  useEffect(() => {
    if (added.current) page.current?.parentElement?.scrollTo({ top: page.current.scrollHeight })
    added.current = false
  }, [last])
  return (
    <div className="st-floats" ref={page}>
      <article className="st-page st-script">
      <header className="st-title">
        <h1 className="title">{numberOf(show, episode.id)}  {episode.title}</h1>
        <Writing label="Theme" value={episode.theme} onChange={(event) => set("theme", (now) => ({ ...now, theme: event.target.value }))} onBlur={settle} />
      </header>
      <section id="goal" className="st-facts">
        <h2 className="heading">Goal</h2>
        <Writing label="Goal" value={episode.goal} onChange={(event) => set("goal", (now) => ({ ...now, goal: event.target.value }))} onBlur={settle} />
        <h2 className="heading">What happens</h2>
        <ol>{episode.happens.map((one, i) => <li key={i}><Writing label={`What happens, ${i + 1}`} value={one} onChange={(event) => set("what happens", (now) => ({ ...now, happens: now.happens.map((all, k) => (k === i ? event.target.value : all)) }))} onBlur={settle} /></li>)}</ol>
      </section>
      {episode.scenes.length > 0 && (
        <section id="pacing">
          <h2 className="heading">Pacing</h2>
          <Pacing scenes={episode.scenes.map((scene, i) => ({ id: scene.id, name: `${i + 1}  ${scene.name}`, length: lengthOf(scene.shots), tension: episode.tension[i] ?? 0.5, value: `${Math.round(lengthOf(scene.shots) / second)} s` }))} onPick={(id) => page.current?.querySelector(`[id="${id}"]`)?.scrollIntoView({ block: "start" })} />
        </section>
      )}
      <section id="script" className="st-lines">
        <div className="st-lines-head">
          <h2 className="heading">Script</h2>
          {cast.length > 0 && <Select look="bare" label="Show lines of" value={wanted ?? "everyone"} options={[{ value: "everyone", name: "Everyone" }, ...cast.map((id) => ({ value: id, name: characterOf(show, id)?.name ?? id }))]} onChange={setOnly} />}
        </div>
        {shown.map(({ scene, i }) => (
          <section key={scene.id} id={scene.id} className="st-script-scene">
            <h3 className="heading">
              <span>{i + 1}</span>
              <button type="button" onClick={() => go("edit", { episode: episode.id, scene: scene.id })}>{scene.name}</button>
              <span className="st-quiet body">{sceneSays(scene)}</span>
            </h3>
            {!wanted && <Writing label={`What happens in scene ${i + 1}`} value={scene.what} onChange={(event) => change("scene", (all) => editScene(all, scene.id, (now) => ({ ...now, what: event.target.value })), `${scene.id}:what`)} onBlur={settle} />}
            {scene.shots.map((shot, k) => {
              const seen = shot.picture.people.some(({ who }) => who === wanted)
              if (wanted && !seen && shot.line?.who !== wanted) return null
              return (
                <div key={shot.id} className="st-beat">
                  <button type="button" className="st-beat-label small" onClick={() => go("edit", { episode: episode.id, scene: scene.id, shot: shot.id })}>{label(i, k)}</button>
                  <p className="st-quiet">{shot.what}</p>
                  {shot.line && (!wanted || shot.line.who === wanted) && (
                    <div className="st-line-said">
                      <Person id={shot.line.who} />
                      <Writing label={`${firstName(characterOf(show, shot.line.who)!)}’s line in ${label(i, k)}`} value={shot.line.text} onChange={(event) => change("line", (all) => setShot(all, shot.id, (now) => ({ line: now.line && { ...now.line, text: event.target.value } })), `${shot.id}:line`)} onBlur={settle} />
                    </div>
                  )}
                </div>
              )
            })}
          </section>
        ))}
        {!episode.scenes.length && episode.happens.length > 0 && <Button onClick={() => send(episode.happens.join(" "))}>Draft it from what happens</Button>}
      </section>
    </article>
      <FloatingBox name="What happens next" tucked={tucked} onTuck={onTuck}>
        <MentionBox label="What happens next" value={draft} onChange={setDraft} onSend={send} people={listed(show)} placeholder={episode.scenes.length ? "What happens next" : "Say what happens. One sentence is one scene."} />
      </FloatingBox>
    </div>
  )
}
