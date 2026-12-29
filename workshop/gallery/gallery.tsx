import { ArrowLeft, Check, Code, Copy, Moon, Sun } from "lucide-react"
import { useEffect, useState } from "react"
import { Button, IconButton, TextField } from "../../src/index.ts"
import tokens from "../../src/theme/tokens.json"
import { catalogue, type Item } from "./catalogue.ts"

function Entry({ item }: { item: Item }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const code = item.code.replaceAll("../../src/index.ts", "@nessalabs/video-ui").trim()
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <article id={item.id} className="gl-entry">
      <header>
        <h3 className="heading">{item.name}</h3>
        <IconButton name={open ? "Hide code" : "Show code"} on={open} onClick={() => setOpen(!open)}><Code aria-hidden /></IconButton>
      </header>
      {item.note && <p className="body gl-note">{item.note}</p>}
      <div className="gl-example" data-layout={item.layout}><item.Example /></div>
      {open && (
        <div className="gl-code">
          <IconButton name={copied ? "Copied" : "Copy"} onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true), () => {})}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}</IconButton>
          <pre tabIndex={0}><code>{code}</code></pre>
        </div>
      )}
    </article>
  )
}

const pairs = [["ground", "lane", "raised", "field", "line", "ink-quiet", "ink"], ["picture", "voice", "music", "words", "now", "focus", "problem"]]

function Foundations() {
  return (
    <section>
      <h2 className="title" id="foundations">Foundations</h2>
      <article className="gl-entry" id="colour">
        <header><h3 className="heading">Colour</h3></header>
        <p className="body gl-note">The interface is grey so the footage is the only colour. Clips are tinted by what they hold, and red is only the playhead or a recording.</p>
        {pairs.map((names, i) => (
          <div key={i} className="gl-colours">
            {names.map((name) => {
              const token = tokens.color.tokens.find((one) => one.name === name)!
              return <div key={name} title={token.usage}><span style={{ background: `var(--${name})` }} /><span className="small">{name}</span></div>
            })}
          </div>
        ))}
      </article>
      <article className="gl-entry" id="type">
        <header><h3 className="heading">Type</h3></header>
        <dl className="gl-type">
          {tokens.type.groups.flatMap((group) => group.styles).map((style) => (
            <div key={style.name}><dt className="small">{style.name}</dt><dd className={style.name}>{style.sample}</dd></div>
          ))}
        </dl>
      </article>
    </section>
  )
}

export function Gallery({ dark, onDark, onEditor, onBench }: { dark: boolean; onDark: (dark: boolean) => void; onEditor: () => void; onBench: () => void }) {
  const [find, setFind] = useState("")
  const wanted = find.trim().toLowerCase()
  const groups = catalogue.map((group) => ({ ...group, items: group.items.filter((item) => item.name.toLowerCase().includes(wanted)) })).filter((group) => group.items.length)
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ block: "start" })
  return (
    <div className="cr-root gl">
      <nav aria-label="Components">
        <div className="gl-nav-top">
          <Button look="bare" icon={<ArrowLeft aria-hidden />} onClick={onEditor}>Studio</Button>
          <IconButton name={dark ? "Light theme" : "Dark theme"} onClick={() => onDark(!dark)}>{dark ? <Sun aria-hidden /> : <Moon aria-hidden />}</IconButton>
        </div>
        <TextField label="Find a component" type="search" placeholder="Find" value={find} onChange={(event) => setFind(event.target.value)} />
        <div className="gl-links">
          {!wanted && <div><button type="button" className="label" onClick={() => go("foundations")}>Foundations</button><button type="button" className="label" onClick={onBench}>Timeline test page</button></div>}
          {groups.map((group) => (
            <div key={group.name}>
              <h2 className="small">{group.name}</h2>
              {group.items.map((item) => <button type="button" key={item.id} className="body" onClick={() => go(item.id)}>{item.name}</button>)}
            </div>
          ))}
        </div>
      </nav>
      <main>
        {!wanted && <Foundations />}
        {groups.map((group) => (
          <section key={group.name}>
            <h2 className="title">{group.name}</h2>
            {group.items.map((item) => <Entry key={item.id} item={item} />)}
          </section>
        ))}
        {!groups.length && <p className="body gl-note">No component is called “{find}”.</p>}
      </main>
    </div>
  )
}
