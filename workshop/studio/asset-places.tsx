import { Pause, Play, Plus, Sparkles } from "lucide-react"
import { useContext, useMemo, useRef, useState } from "react"
import { Button, IconButton, RowList, Select } from "../../src/index.ts"
import { stageOf } from "../../src/studio/model/shot-life.ts"
import { useHearing } from "./edit-panel.tsx"
import { stageWord } from "./finish.tsx"
import { Around } from "./people.tsx"
import { Writing } from "./script-place.tsx"
import { editParts, numberOf, second, shotsWith, worldOf, type Asset, type Episode, type Show } from "./show.ts"
import { AssetPicture, Still } from "./stage-view.tsx"
import { price, type useShow } from "./store.ts"

const kinds = ["Place", "Prop", "Sound"]

function Hear({ asset, version = 1, name = `Hear ${asset.name}` }: { asset: Asset; version?: number; name?: string }) {
  const { hearing, hear, stop } = useHearing()
  return <IconButton name={hearing ? "Stop" : name} onClick={() => (hearing ? stop() : hear("one", { sound: asset.sound!, volume: -8, fade: 0.2, length: 4 * second }, version))}>{hearing ? <Pause aria-hidden /> : <Play aria-hidden />}</IconButton>
}

export function AssetRows({ show, episodes, kind = "all" }: { show: Show; episodes?: readonly Episode[]; kind?: string }) {
  const { go } = useContext(Around)
  const rows = show.assets.map((asset) => ({ asset, clips: shotsWith(show, asset).filter(({ episode }) => !episodes || episodes.includes(episode)) })).filter(({ asset, clips }) => (!episodes || clips.length) && (kind === "all" || asset.kind === kind))
  if (!rows.length) return <p className="st-quiet">Nothing here yet.</p>
  return (
    <RowList
      label="Assets"
      columns={["Name", "Kind", "Clips"]}
      onOpen={(id, inNewTab) => go("asset", { open: id, inNewTab })}
      rows={rows.map(({ asset, clips }) => ({ id: asset.id, name: asset.name, picture: <span className="st-thumb">{asset.draws ? <AssetPicture asset={asset} show={show} /> : <Hear asset={asset} />}</span>, values: [asset.kind, clips.length || "None"] }))}
    />
  )
}

export function AssetsPlace({ show, episodes }: { show: Show; episodes?: readonly Episode[] }) {
  const { go } = useContext(Around)
  const [kind, setKind] = useState("all")
  return (
    <article className="st-page">
      <div className="st-list-head">
        <h1 className="title">Assets</h1>
        <Select look="bare" label="Kind" value={kind} options={[{ value: "all", name: "Every kind" }, ...kinds.map((one) => ({ value: one, name: `${one}s` }))]} onChange={setKind} />
        <span className="st-gap" />
        <Button icon={<Plus aria-hidden />} onClick={() => go("create")}>New</Button>
      </div>
      <AssetRows show={show} episodes={episodes} kind={kind} />
    </article>
  )
}

const partsOf = (asset: Asset) => Object.fromEntries(asset.parts.map(({ key, value }) => [key, value]))

export function AssetPlace({ store, asset, section }: { store: ReturnType<typeof useShow>; asset: Asset; section: string }) {
  const { show, change, settle } = store
  const { go } = useContext(Around)
  const world = useMemo(() => worldOf(show), [show.look, show.parts])
  const [editing, setEditing] = useState(false)
  const [skip, setSkip] = useState<ReadonlySet<string>>(new Set())
  const start = useRef<Record<string, string>>({})
  const clips = shotsWith(show, asset)
  const old = clips.filter(({ shot }) => stageOf(shot.life) === "old")
  const chosen = old.filter(({ shot }) => !skip.has(shot.id))
  const save = (name: string, all: Show, parts: Record<string, string>): Show => ({ ...all, assets: all.assets.map((one) => (one.id === asset.id ? { ...one, versions: [...one.versions, { id: `v${one.versions.length + 1}`, name, when: "Just now", parts }] } : one)) })
  const edit = () => {
    if (!editing) start.current = partsOf(asset)
    else if (JSON.stringify(start.current) !== JSON.stringify(partsOf(asset))) change("version", (all) => save("Before this change", all, start.current))
    setEditing(!editing)
  }
  const restore = (parts: Readonly<Record<string, string>>) => change("version", (all) => editParts(save("Before going back", all, partsOf(asset)), asset, parts))
  return (
    <article className="st-page">
      <header className="st-asset-head">
        {asset.draws ? <AssetPicture asset={asset} show={show} /> : <Hear asset={asset} />}
        <div>
          <div className="st-list-head">
            <h1 className="title">{asset.name}</h1>
            <span className="st-quiet">{asset.kind}</span>
            <span className="st-gap" />
            {asset.parts.length > 0 && <Button aria-expanded={editing} onClick={edit}>{editing ? "Done" : "Edit"}</Button>}
          </div>
          <Writing label="Description" value={asset.what} onChange={(event) => change("description", (all) => ({ ...all, assets: all.assets.map((one) => (one.id === asset.id ? { ...one, what: event.target.value } : one)) }), `${asset.id}:what`)} onBlur={settle} />
          {editing && (
            <div className="st-parts">
              {asset.parts.map((part) => (
                <label key={part.key}><input type="color" value={part.value} aria-label={part.name} onChange={(event) => change(part.name.toLowerCase(), (all) => editParts(all, asset, { [part.key]: event.target.value }), `${asset.id}:${part.key}`)} onBlur={settle} />{part.name}</label>
              ))}
            </div>
          )}
        </div>
      </header>
      {section === "versions" ? (
        <div className="st-outfits st-was">
          <figure><AssetPicture asset={asset} show={show} /><figcaption><span>Now</span></figcaption></figure>
          {[...asset.versions].reverse().map((version) => (
            <figure key={version.id}>
              <AssetPicture asset={asset} show={show} parts={{ ...show.parts, ...version.parts }} />
              <figcaption><span>{version.name}</span><span className="st-quiet small">{version.when}</span><Button onClick={() => restore(version.parts)}>Use this</Button></figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <>
          <div className="st-list-head">
            <h2 className="heading">{clips.length} {clips.length === 1 ? "clip" : "clips"}</h2>
            <span className="st-gap" />
            {old.length > 0 && <Button look="main" icon={<Sparkles aria-hidden />} disabled={!chosen.length} onClick={() => store.make(chosen.map(({ shot }) => shot.id))}>Regenerate {chosen.length} {chosen.length === 1 ? "video" : "videos"}<span className="st-price">{price(chosen.map(({ shot }) => shot))}</span></Button>}
          </div>
          <div className="st-clips">
            {clips.map(({ shot, scene, label, episode }) => {
              const isOld = stageOf(shot.life) === "old"
              return (
                <div key={shot.id} className="st-clip">
                  <button type="button" onClick={(event) => go("edit", { episode: episode.id, scene: scene.id, shot: shot.id, inNewTab: event.metaKey || event.ctrlKey })}>
                    <Still shot={shot} world={world} name="" />
                    <span>{label}  {shot.what}</span>
                    <span className="st-quiet small">{numberOf(show, episode.id)}  {episode.title}</span>
                  </button>
                  {isOld ? <label className="small"><input type="checkbox" checked={!skip.has(shot.id)} onChange={() => setSkip((now) => new Set(now.has(shot.id) ? [...now].filter((id) => id !== shot.id) : [...now, shot.id]))} />Old video</label> : <span className="st-quiet small">{stageWord(shot, scene)}</span>}
                </div>
              )
            })}
          </div>
        </>
      )}
    </article>
  )
}
