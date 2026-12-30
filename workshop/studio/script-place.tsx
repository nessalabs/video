import { FileText, Maximize2, MessageSquarePlus, Plus, Trash2, UserRound, X } from "lucide-react"
import { useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react"
import { Button, Dialog, FloatingBox, IconButton, LineList, Menu, MentionBox, Pacing, Select, walkLines, Writing } from "../../src/index.ts"
import { looksLikeScript, readScript } from "../../src/studio/model/script.ts"
import { draftScenes } from "./drafting.ts"
import { sceneSays } from "./finish.tsx"
import { Around, Face, listed, Person } from "./people.tsx"
import { characterOf, editEpisode, editScene, editShot, firstName, inEpisode, inScene, label, lengthOf, numberOf, second, type Episode, type Scene, type Shot, type Show } from "./show.ts"
import type { useShow } from "./store.ts"
import { addShot, blankScene, blankShot, counts, cueIn, fromScript, hush, meet, namedForLine, nextSpeaker, putScenes, removeScene, removeShot, say, strangers, typeLine } from "./writing.ts"

type Store = ReturnType<typeof useShow>
type Put = (field: string, name: string, edit: (show: Show) => Show, end?: boolean) => void

const joined = (names: readonly string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`)
const many = (count: number, name: string) => `${count} ${name}${count === 1 ? "" : "s"}`

const isName = (name: string) => name.split(" ").every((word) => /^\p{Lu}/u.test(word))

function AddScript({ show, onAdd, ...rest }: { show: Show; open: boolean; onOpenChange: (open: boolean) => void; onAdd: (text: string) => void }) {
  const [text, setText] = useState("")
  const found = readScript(text)
  const { scenes, shots, lines } = counts(found)
  const fresh = strangers(show, found)
  return (
    <Dialog
      {...rest}
      title="Add a script"
      actions={
        <>
          <span className="st-gap" role="status">{scenes > 0 && [many(scenes, "scene"), many(shots, "shot"), many(lines, "line")].join(", ")}{fresh.length > 0 && `. ${joined(fresh)} ${fresh.length > 1 ? "are" : "is"} new.`}</span>
          <Button look="main" disabled={!scenes} onClick={() => (onAdd(text), setText(""))}>Add</Button>
        </>
      }
    >
      <textarea className="cr-field st-paste body" aria-label="Script" autoFocus spellCheck={false} value={text} onChange={(event) => setText(event.target.value)} placeholder={"1 Boathouse kitchen\nBefore dawn. The kettle has gone cold.\n\n1A Both of them, the table between\nMara: You wrote it down.\n\n2 The pier"} />
      <label className="st-open-file"><FileText aria-hidden /><span>Open a file</span><input type="file" accept=".txt,.md,.fountain,text/plain" onChange={(event) => void event.target.files?.[0]?.text().then(setText)} /></label>
    </Dialog>
  )
}

function Beat({ store, scene, shot, name, put, only }: { store: Store; scene: Scene; shot: Shot; name: string; put: Put; only: string | null }) {
  const { show, change, settle } = store
  const speak = (who: string, words = shot.line?.text ?? "") => put(`line:${shot.id}`, "line", (all) => say(all, shot.id, who, words), true)
  const after = (rest: string) => {
    const next = { ...blankShot(shot), what: rest }
    put(`what:${next.id}`, "new shot", (all) => addShot(all, scene.id, shot.id, next))
  }
  const answer = () => {
    const who = nextSpeaker(show, scene, shot.id)
    if (!who) return
    const next = blankShot(shot)
    put(`line:${next.id}`, "new line", (all) => say(addShot(all, scene.id, shot.id, next), next.id, who))
  }
  const drop = () => {
    const at = scene.shots.indexOf(shot)
    const beside = scene.shots[at - 1] ?? scene.shots[at + 1] ?? shot
    put(beside.line ? `line:${beside.id}` : `what:${beside.id}`, "delete", (all) => removeShot(all, scene.id, shot.id), true)
  }
  const quiet = () => (namedForLine(show, shot) && scene.shots.length > 1 ? drop() : put(`what:${shot.id}`, "remove line", (all) => hush(all, shot.id), true))
  const hear = (name: string, words: string) => put(`line:${shot.id}`, "line", (all) => {
    const met = meet(shot.line ? all : editShot(all, shot.id, (now) => ({ ...now, what: "" })), name)
    return say(met.show, shot.id, met.id, words)
  }, true)
  const describe = (text: string) => {
    const cue = cueIn(text, show)
    if (cue && cue.who && !shot.line) hear(cue.name, cue.words)
    else change("description", (all) => editShot(all, shot.id, (now) => ({ ...now, what: text })), `${shot.id}:what`)
  }
  const inWhat = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return
    const { value, selectionStart, selectionEnd } = event.currentTarget
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      const cue = shot.line ? null : cueIn(value, show)
      if (cue && isName(cue.name) && cue.words) return hear(cue.name, cue.words)
      const rest = value.slice(selectionEnd)
      if (rest || value.slice(0, selectionStart) !== value) change("description", (all) => editShot(all, shot.id, (now) => ({ ...now, what: value.slice(0, selectionStart).trimEnd() })))
      after(rest.trimStart())
    } else if (event.key === "Backspace" && !value && !shot.line && scene.shots.length > 1) {
      event.preventDefault()
      drop()
    }
  }
  const inLine = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      const cue = cueIn(shot.line!.text, show)
      if (cue && isName(cue.name) && cue.words) hear(cue.name, cue.words)
      else if (shot.line!.text) answer()
    } else if (event.key === "Backspace" && !shot.line!.text) {
      event.preventDefault()
      quiet()
    }
  }
  const typed = (text: string) => {
    const cue = cueIn(text, show)
    if (cue?.who) return hear(cue.name, cue.words)
    change("line", (all) => typeLine(all, shot.id, text), `${shot.id}:line`)
  }
  const { go } = useContext(Around)
  const here = inScene(scene)
  const speakers = [...here, ...show.characters.map(({ id }) => id).filter((id) => !here.includes(id))]
  const line = shot.line && (!only || shot.line.who === only) ? shot.line : null
  return (
    <div className="st-beat">
      <div className="st-beat-row">
        <IconButton className="st-beat-label small" name={`Open ${name}`} onClick={() => go("edit", { scene: scene.id, shot: shot.id })}>{name}</IconButton>
        <Writing label={`What ${name} shows`} className="st-quiet" data-field={`what:${shot.id}`} value={shot.what} placeholder="What we see, or Mara: what she says" onChange={(event) => describe(event.target.value)} onKeyDown={inWhat} onBlur={settle} />
        <span className="st-acts">
          {!shot.line && show.characters.length > 0 && <IconButton name="Add a line" onClick={() => speak(nextSpeaker(show, scene, shot.id)!, "")}><MessageSquarePlus aria-hidden /></IconButton>}
          <IconButton name={`Delete ${name}`} disabled={scene.shots.length < 2} onClick={drop}><Trash2 aria-hidden /></IconButton>
        </span>
      </div>
      {line && (
        <div className="st-beat-row st-line-said">
          <Face id={line.who} />
          <div>
            <Person id={line.who} />
            <Writing label={`${firstName(characterOf(show, line.who)!)}’s line in ${name}`} data-field={`line:${shot.id}`} value={line.text} placeholder="What they say" onChange={(event) => typed(event.target.value)} onKeyDown={inLine} onBlur={settle} />
          </div>
          <span className="st-acts">
            <Menu align="end" items={speakers.map((id) => ({ name: characterOf(show, id)!.name, icon: <Face id={id} size="small" />, onSelect: () => speak(id) }))}><IconButton name="Said by"><UserRound aria-hidden /></IconButton></Menu>
            <IconButton name="Remove line" onClick={quiet}><X aria-hidden /></IconButton>
          </span>
        </div>
      )}
    </div>
  )
}

export function ScriptPlace({ store, episode, asked, onAsked }: { store: Store; episode: Episode; asked: string | null; onAsked: () => void }) {
  const { show, change, settle } = store
  const { go } = useContext(Around)
  const [only, setOnly] = useState("everyone")
  const [draft, setDraft] = useState("")
  const [pasting, setPasting] = useState(false)
  const page = useRef<HTMLDivElement>(null)
  const next = useRef<{ field: string; end: boolean } | null>(null)
  const cast = inEpisode(episode)
  const wanted = cast.includes(only) ? only : null
  const set = (name: string, edit: (now: Episode) => Episode) => change(name, (all) => editEpisode(all, episode.id, edit), `${episode.id}:${name}`)
  const shown = episode.scenes.map((scene, i) => ({ scene, i })).filter(({ scene }) => !wanted || inScene(scene).includes(wanted))
  useLayoutEffect(() => {
    const to = next.current
    const field = to && page.current?.querySelector<HTMLTextAreaElement>(`[data-field="${CSS.escape(to.field)}"]`)
    if (!field) return
    next.current = null
    field.focus()
    if (to.field.startsWith("name:")) field.select()
    else field.setSelectionRange(to.end ? field.value.length : 0, to.end ? field.value.length : 0)
    field.scrollIntoView({ block: "nearest" })
  })
  useEffect(() => {
    if (!asked) return
    next.current = { field: `name:${asked}`, end: true }
    onAsked()
  }, [asked])
  const put: Put = (field, name, edit, end = false) => {
    next.current = { field, end }
    change(name, edit)
  }
  const bring = (id: string | null) => {
    setOnly("everyone")
    added.current = id
  }
  const paste = (text: string) => {
    const made = fromScript(show, episode.id, readScript(text))
    change("script", () => made.show)
    bring(made.first)
  }
  const send = (text: string) => {
    setDraft("")
    if (looksLikeScript(text)) return paste(text)
    const scenes = draftScenes(show, text)
    change("draft", (all) => putScenes(all, episode.id, null, scenes))
    bring(scenes[scenes.length - 1]?.id ?? null)
  }
  const added = useRef<string | null>(null)
  useEffect(() => {
    if (!added.current) return
    page.current?.querySelector(`[id="${CSS.escape(added.current)}"]`)?.scrollIntoView({ block: "start" })
    added.current = null
  }, [episode.scenes.length])
  const newScene = (after: string | null) => {
    const scene = blankScene(episode, after)
    setOnly("everyone")
    put(`name:${scene.id}`, "new scene", (all) => putScenes(all, episode.id, after, [scene]))
  }
  return (
    <div className="st-floats" ref={page} onKeyDown={walkLines}>
      <article className="st-page st-script">
        <header className="st-title">
          <h1 className="title st-numbered"><span>{numberOf(show, episode.id)}</span><Writing className="title" label="Title" value={episode.title} onChange={(event) => set("title", (now) => ({ ...now, title: event.target.value.replace(/\n/g, " ") }))} onBlur={settle} /></h1>
          <Writing label="Theme" value={episode.theme} placeholder="What it is about" onChange={(event) => set("theme", (now) => ({ ...now, theme: event.target.value }))} onBlur={settle} />
        </header>
        <section id="goal" className="st-facts">
          <h2 className="heading">Goal</h2>
          <Writing label="Goal" value={episode.goal} placeholder="What has changed by the end" onChange={(event) => set("goal", (now) => ({ ...now, goal: event.target.value }))} onBlur={settle} />
          <h2 className="heading">What happens</h2>
          <LineList label="What happens" lines={episode.happens} add="Add what happens" placeholder="The first thing that happens" onChange={(happens, typing) => change("what happens", (all) => editEpisode(all, episode.id, (now) => ({ ...now, happens })), typing ? `${episode.id}:happens` : undefined)} onDone={settle} />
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
            <span className="st-gap" />
            <Button icon={<FileText aria-hidden />} onClick={() => setPasting(true)}>Add a script</Button>
          </div>
          {shown.map(({ scene, i }) => (
            <section key={scene.id} id={scene.id} className="st-script-scene">
              <h3 className="heading">
                <span>{i + 1}</span>
                <Writing className="heading" label={`Name of scene ${i + 1}`} data-field={`name:${scene.id}`} value={scene.name} placeholder="Where it is" onChange={(event) => change("scene name", (all) => editScene(all, scene.id, (now) => ({ ...now, name: event.target.value.replace(/\n/g, " ") })), `${scene.id}:name`)} onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && (event.preventDefault(), page.current?.querySelector<HTMLElement>(`[data-field="scene:${CSS.escape(scene.id)}"]`)?.focus())} onBlur={settle} />
                <span className="st-quiet body st-scene-says">{sceneSays(scene)}</span>
                <span className="st-acts">
                  <IconButton name={`Open scene ${i + 1}`} onClick={() => go("edit", { episode: episode.id, scene: scene.id })}><Maximize2 aria-hidden /></IconButton>
                  <IconButton name="New scene after this" onClick={() => newScene(scene.id)}><Plus aria-hidden /></IconButton>
                  <IconButton name={`Delete scene ${i + 1}`} onClick={() => change("delete scene", (all) => removeScene(all, episode.id, scene.id))}><Trash2 aria-hidden /></IconButton>
                </span>
              </h3>
              {!wanted && <Writing label={`What happens in scene ${i + 1}`} data-field={`scene:${scene.id}`} value={scene.what} placeholder="When it is, and what is going on" onChange={(event) => change("scene", (all) => editScene(all, scene.id, (now) => ({ ...now, what: event.target.value })), `${scene.id}:what`)} onKeyDown={(event) => event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && (event.preventDefault(), page.current?.querySelector<HTMLElement>(`[data-field="what:${CSS.escape(scene.shots[0]!.id)}"]`)?.focus())} onBlur={settle} />}
              {scene.shots.map((shot, k) => (wanted && shot.line?.who !== wanted && !shot.picture.people.some(({ who }) => who === wanted) ? null : <Beat key={shot.id} store={store} scene={scene} shot={shot} name={label(i, k)} put={put} only={wanted} />))}
              {!wanted && (
                <div className="st-more">
                  <Button look="bare" icon={<Plus aria-hidden />} onClick={() => { const shot = blankShot(scene.shots[scene.shots.length - 1]); put(`what:${shot.id}`, "new shot", (all) => addShot(all, scene.id, null, shot)) }}>Shot</Button>
                  {show.characters.length > 0 && <Button look="bare" icon={<Plus aria-hidden />} onClick={() => { const shot = blankShot(scene.shots[scene.shots.length - 1]); put(`line:${shot.id}`, "new line", (all) => say(addShot(all, scene.id, null, shot), shot.id, nextSpeaker(all, scene, null)!)) }}>Line</Button>}
                </div>
              )}
            </section>
          ))}
          {!wanted && (
            <div className="st-more st-new-scene">
              <Button icon={<Plus aria-hidden />} onClick={() => newScene(null)}>New scene</Button>
              {!episode.scenes.length && episode.happens.some(Boolean) && <Button onClick={() => send(episode.happens.filter(Boolean).map((one) => (/[.!?]$/.test(one) ? one : `${one}.`)).join(" "))}>Draft it from what happens</Button>}
            </div>
          )}
        </section>
      </article>
      <FloatingBox name="What happens next" needed={!!draft || !episode.scenes.length}>
        <MentionBox label="What happens next" value={draft} onChange={setDraft} onSend={send} people={listed(show)} placeholder={episode.scenes.length ? "What happens next" : "Say what happens. One sentence is one scene."} />
      </FloatingBox>
      <AddScript show={show} open={pasting} onOpenChange={setPasting} onAdd={(text) => (setPasting(false), paste(text))} />
    </div>
  )
}
