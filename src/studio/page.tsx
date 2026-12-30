import { baseKeymap } from "prosemirror-commands"
import { keymap } from "prosemirror-keymap"
import { Plugin, TextSelection, type EditorState, type Transaction } from "prosemirror-state"
import { Decoration, DecorationSet, EditorView, type NodeView } from "prosemirror-view"
import type { Node } from "prosemirror-model"
import { Bot, Scissors, UserPlus } from "lucide-react"
import { useEffect, useImperativeHandle, useLayoutEffect, useReducer, useRef, useState, type ReactNode, type Ref } from "react"
import { createPortal, flushSync } from "react-dom"
import { Button } from "../controls/button.tsx"
import { Select } from "../controls/menu.tsx"
import { Options } from "./options.tsx"
import { noAsks, showing, step, type Option } from "./model/ask.ts"
import { answered, atEnd as endOf, backspace, blockOf, blocksIn, enter, fromText, helper, named, put, question, shownAs, start, tab, takeOut, toText, turn, typed, untab, type Block, type BlockKind, type Press, type Rules, type Speaker } from "./model/page.ts"

export type { Block, BlockKind } from "./model/page.ts"
export type PageSpeaker = Speaker & { note?: string; picture?: ReactNode }
export type PageHandle = { reveal: (ref: string, focus?: boolean) => void; put: (text: string, atEnd?: boolean) => void; focus: () => void; end: () => void }
export type PageProps = {
  label: string
  blocks: readonly Block[]
  onChange: (blocks: readonly Block[], typing: boolean) => void
  onSettle?: () => void
  onAside?: (text: string) => void
  onMeet?: (name: string) => string
  onAsk?: (question: string, page: readonly Block[], at: number, turn: number) => Promise<readonly Option[]>
  aside?: readonly string[]
  speakers?: readonly PageSpeaker[]
  headFirst?: boolean
  headName: string
  hints: { head: string; lead: string; text: string; said?: string }
  number?: (at: number) => ReactNode
  mark?: (ref: string) => ReactNode
  sayer?: (who: string, give: (who: string) => void) => ReactNode
  only?: string | null
  centred?: boolean
  onPlace?: (head: string | null) => void
  fresh: () => string
  ref?: Ref<PageHandle>
}

const listen = new Set([helper.id, "note", "notes", "later", "then", "sound", "music", "title", "cut", "super", "caption", "and", "but", "remember", "listen", "look", "wait", "no", "yes"])
const introduced = /^@?(\p{Lu}[\p{L}'’.-]*(?: \p{Lu}[\p{L}'’.-]*){0,2}): (\S.*)$/u
const asking = /(^|\s)@([\p{L}'’-]*)$/u

class BlockView implements NodeView {
  dom = document.createElement("div")
  aside = document.createElement("div")
  who = document.createElement("div")
  under = document.createElement("div")
  contentDOM: HTMLElement
  constructor(public node: Node, readonly at: () => number | undefined, readonly views: Set<BlockView>) {
    const { kind } = blockOf(node)
    this.dom.className = "cr-block"
    this.dom.dataset.kind = kind
    this.aside.className = "cr-block-aside"
    this.who.className = "cr-block-who"
    this.contentDOM = document.createElement(kind === "head" ? "h2" : "p")
    this.contentDOM.className = "cr-block-text"
    this.under.className = "cr-block-under"
    for (const part of [this.aside, this.who, this.under]) part.contentEditable = "false"
    this.dom.append(this.aside, ...(kind === "said" || kind === "ask" ? [this.who] : []), this.contentDOM, ...(kind === "ask" ? [this.under] : []))
    views.add(this)
    this.name()
  }
  name() {
    if (this.node.type.name === "head") this.dom.id = this.node.attrs.ref ?? ""
  }
  update(node: Node) {
    if (node.type !== this.node.type) return false
    this.node = node
    this.name()
    return true
  }
  ignoreMutation(change: { target: globalThis.Node; type: string }) {
    return change.type !== "selection" && !this.contentDOM.contains(change.target)
  }
  stopEvent(event: Event) {
    return !this.contentDOM.contains(event.target as globalThis.Node) && event.target !== this.dom && !/^drag|^drop/.test(event.type)
  }
  destroy() {
    this.views.delete(this)
  }
}

const caretBlock = (state: EditorState) => state.selection.$from.index(0)

function hinted(state: EditorState, { hints, only }: PageProps) {
  const all = blocksIn(state.doc)
  const marks: Decoration[] = []
  let inside = false
  state.doc.forEach((node, at, i) => {
    const { kind, text, who } = all[i]!
    if (only && kind === "head") inside = false
    const off = !!only && kind !== "head" && who !== only
    const lone = kind === "text" && all[i - 1]?.kind === "head" && all[i + 1]?.kind !== "text" && all[i + 1]?.kind !== "said"
    const hint = text ? null : kind === "head" ? hints.head : kind === "said" ? (hints.said ?? "") : kind === "ask" ? "What happens next?" : i === caretBlock(state) || lone ? (all[i - 1]?.kind === "head" ? hints.lead : hints.text) : null
    if (hint === null && !off) return
    marks.push(Decoration.node(at, at + node.nodeSize, { ...(hint === null ? {} : { "data-hint": "", style: `--hint: ${JSON.stringify(hint)}` }), ...(off ? { "data-off": "" } : {}) }))
  })
  return DecorationSet.create(state.doc, marks)
}

type Asking = { from: number; to: number; find: string; start: boolean; x: number; top?: number; bottom?: number }

export function Page(props: PageProps) {
  const now = useRef(props)
  now.current = props
  const { label, blocks, speakers = [], number, mark, sayer, centred, ref } = props
  const frame = useRef<HTMLDivElement>(null)
  const place = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const views = useRef(new Set<BlockView>())
  const [, draw] = useReducer((n: number) => n + 1, 0)
  const [over, setOver] = useState<BlockView | null>(null)
  const [ask, setAsk] = useState<Asking | null>(null)
  const [picked, setPicked] = useState(0)
  const [asks, tell] = useReducer(step, noAsks)
  const asksNow = useRef(asks)
  asksNow.current = asks
  const [chosen, setChosen] = useState<{ id: string; at: number } | null>(null)
  const [bar, setBar] = useState<{ x: number; y: number; kind: BlockKind } | null>(null)
  const silent = useRef(false)
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)

  const rules = useRef<Rules>({ headFirst: !!props.headFirst, speakers: () => (now.current.headFirst ? (now.current.speakers ?? []) : []), fresh: () => now.current.fresh() })
  const found = ask ? speakers.filter(({ name }) => name.split(" ").some((part) => part.toLowerCase().startsWith(ask.find.toLowerCase()))) : []
  const nessa = ask && props.onAsk && helper.id.startsWith(ask.find.toLowerCase())
  const newcomer = ask && ask.start && ask.find && props.onMeet && !nessa && !named(speakers, ask.find) ? ask.find.replace(/^./, (letter) => letter.toUpperCase()) : null
  const choices = [...(nessa ? [{ id: helper.id, name: helper.name, note: "Ideas", picture: <Bot aria-hidden /> }] : []), ...found.map((one) => ({ id: one.id, name: one.name, note: one.note, picture: one.picture })), ...(newcomer ? [{ id: null, name: newcomer, note: "New", picture: <UserPlus aria-hidden /> }] : [])]
  const at = Math.min(picked, choices.length - 1)

  const send = (tr: Transaction | null) => {
    if (!tr || !view.current) return false
    view.current.dispatch(tr)
    return true
  }
  const press = (key: Press) => () => send(key(view.current!.state, rules.current))
  const cut = () => {
    const out = takeOut(view.current!.state)
    if (!out || !now.current.onAside) return false
    now.current.onSettle?.()
    send(out.tr)
    now.current.onAside(toText(out.cut, nameOf))
    view.current!.focus()
    return true
  }
  const nameOf = (id: string) => (now.current.speakers ?? []).find((one) => one.id === id)?.name.split(" ")[0] ?? id
  const read = (text: string) => {
    const met = new Map<string, string>()
    if (!now.current.headFirst) return fromText(text, () => null)
    return fromText(text, (name) => {
      if (name.toLowerCase() === helper.id) return null
      const known = named(now.current.speakers ?? [], name)?.id ?? met.get(name.split(" ")[0]!.toLowerCase())
      if (known || !now.current.onMeet) return known ?? null
      const id = now.current.onMeet(name)
      met.set(name.split(" ")[0]!.toLowerCase(), id)
      return id
    })
  }
  const bring = (text: string) => {
    if (!text.trim() || !view.current) return
    now.current.onSettle?.()
    const flat = text.replace(/\s*\n\s*$/, "")
    send(/\n/.test(flat) || introduced.test(flat) ? put(view.current.state, read(flat)) : view.current.state.tr.insertText(flat).scrollIntoView())
    now.current.onSettle?.()
  }
  const introduce = () => {
    const { state } = view.current!
    const { $from, empty } = state.selection
    const block = blockOf($from.parent)
    const [, name, words] = introduced.exec(block.text) ?? []
    if (!empty || !name || block.kind === "head" || $from.parentOffset < block.text.length || !now.current.onMeet || listen.has(name.toLowerCase())) return
    const known = named(now.current.speakers ?? [], name)?.id ?? now.current.onMeet(name)
    send(turn(state, "said", known, words))
  }
  const consult = (id: string, text: string, again = false) => {
    const wanted = now.current.onAsk
    if (!wanted || !text.trim() || (!again && showing(asksNow.current, id, text).phase !== "writing")) return false
    const next = step(asksNow.current, { type: "ask", id, question: text })
    if (next === asksNow.current) return false
    asksNow.current = next
    tell({ type: "ask", id, question: text })
    setChosen(null)
    const page = blocksIn(view.current!.state.doc)
    void wanted(text.trim(), page, page.findIndex(({ ref }) => ref === id), next.turn).then((options) => tell({ type: "answer", id, turn: next.turn, options }))
    return true
  }
  const resolve = (id: string, option: Option) => {
    now.current.onSettle?.()
    if (send(answered(view.current!.state, id, option))) now.current.onSettle?.()
    setChosen(null)
    view.current!.focus()
  }
  const inAsk = () => {
    const block = blockOf(view.current!.state.selection.$from.parent)
    return block.kind === "ask" && block.ref ? { id: block.ref, text: block.text, now: showing(asksNow.current, block.ref, block.text) } : null
  }
  const onward = () => {
    const at = inAsk()
    if (!at) return false
    if (at.now.phase === "offered" && chosen?.id === at.id) return (resolve(at.id, at.now.options[chosen.at]!), true)
    return consult(at.id, at.text)
  }
  const along = (by: 1 | -1) => {
    const at = inAsk()
    if (at?.now.phase !== "offered") return false
    const next = (chosen?.id === at.id ? chosen.at : -1) + by
    if (next < -1 || next >= at.now.options.length || (next < 0 && chosen?.id !== at.id)) return false
    setChosen(next < 0 ? null : { id: at.id, at: next })
    return true
  }
  const pressed = useRef({ onward, along })
  pressed.current = { onward, along }
  const take = (choice: (typeof choices)[number]) => {
    const { state } = view.current!
    if (choice.id === helper.id) {
      send(question(state, ask!.from - state.selection.$from.start()))
      setAsk(null)
      return view.current!.focus()
    }
    const who = choice.id ?? now.current.onMeet!(choice.name)
    const block = blockOf(state.selection.$from.parent)
    if (ask!.start && props.headFirst && block.kind !== "head" && block.kind !== "ask") send(turn(state, "said", who, block.text.replace(/^@[\p{L}'’-]*\s*/u, "")))
    else send(state.tr.insertText(`${choice.name.split(" ")[0]} `, ask!.from, ask!.to))
    setAsk(null)
    view.current!.focus()
  }
  const menu = useRef<(key: string) => boolean>(() => false)
  menu.current = (key) => {
    if (!ask || !choices.length) return false
    if (key === "ArrowDown" || key === "ArrowUp") setPicked((at + (key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length)
    else if (key === "Enter" || key === "Tab") take(choices[at]!)
    else if (key === "Escape") setAsk(null)
    else return false
    return true
  }

  const last = useRef<string | null>(null)
  const look = (view: EditorView, wrote = false) => {
    if (view.hasFocus() && now.current.onPlace) {
      const head = blocksIn(view.state.doc).slice(0, caretBlock(view.state) + 1).reverse().find(({ kind }) => kind === "head")?.ref ?? null
      if (head !== last.current || wrote) now.current.onPlace(head)
      last.current = head
    }
    const { $from, empty, from, to } = view.state.selection
    const box = frame.current!.getBoundingClientRect()
    const [, , find] = asking.exec($from.parent.textContent.slice(0, $from.parentOffset)) ?? []
    if (empty && find !== undefined && (now.current.speakers?.length || now.current.onMeet || now.current.onAsk) && view.hasFocus()) {
      const begins = from - find.length - 1
      const { left, top, bottom } = view.coordsAtPos(begins)
      const room = view.dom.closest("[data-scrolls]")?.getBoundingClientRect().bottom ?? innerHeight
      const spot = room - bottom > 276 ? { top: bottom - box.top + 4 } : { bottom: box.bottom - top + 4 }
      setAsk((was) => (was?.find === find && was.from === begins ? was : (setPicked(0), { from: begins, to: from, find, start: $from.parentOffset === find.length + 1 && /text|said/.test(blockOf($from.parent).kind), x: left - box.left, ...spot })))
    } else setAsk(null)
    if (empty || !now.current.onAside || !view.hasFocus()) return setBar(null)
    const [top, end] = [view.coordsAtPos(from), view.coordsAtPos(to, -1)]
    const under = top.top - box.top < 44
    setBar({ x: Math.max(0, Math.min((top.top === end.top ? (top.left + end.right) / 2 : (top.left + box.right) / 2) - box.left - 90, box.width - 190)), y: under ? end.bottom - box.top + 6 : top.top - box.top - 42, kind: blockOf($from.parent).kind })
  }

  useLayoutEffect(() => {
    const open: EditorView = new EditorView(place.current!, {
      state: start(now.current.blocks, rules.current, [
        keymap({ Enter: () => pressed.current.onward() || (introduce(), press(enter)()), ArrowDown: () => pressed.current.along(1), ArrowUp: () => pressed.current.along(-1), Tab: press(tab), "Shift-Tab": press(untab), Backspace: press(backspace), "Mod-Backspace": press(backspace), "Mod-Alt-x": cut, "Shift-Enter": () => send(open.state.tr.insertText("\n").scrollIntoView()) }),
        keymap(baseKeymap),
        new Plugin({ props: { decorations: (state) => hinted(state, now.current) } }),
      ]),
      nodeViews: Object.fromEntries(["head", "prose", "said", "ask"].map((name) => [name, (node: Node, _: EditorView, at: () => number | undefined) => new BlockView(node, at, views.current)])),
      attributes: { "aria-label": now.current.label, role: "textbox", "aria-multiline": "true", spellcheck: "true", class: "cr-page-text" },
      handleKeyDown: (_, event) => {
        const took = !event.isComposing && menu.current(event.key)
        if (took) event.stopPropagation()
        return took
      },
      handleTextInput: (editor, _from, _to, text) => send(typed(editor.state, rules.current, text)),
      handlePaste: (_, event) => {
        const text = event.clipboardData?.getData("text/plain")
        if (!text) return false
        bring(text)
        return true
      },
      handleDrop: (editor, event, _slice, moved) => {
        if (moved) return false
        const spot = editor.posAtCoords({ left: event.clientX, top: event.clientY })
        const file = event.dataTransfer?.files[0]
        const text = event.dataTransfer?.getData("text/plain")
        if (!spot || (!file && !text)) return false
        event.preventDefault()
        editor.dispatch(editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(spot.pos))))
        editor.focus()
        if (file) void file.text().then(bring)
        else bring(text!)
        return true
      },
      clipboardTextSerializer: (slice) => {
        const all = blocksIn(slice.content as unknown as Node)
        return all.length < 2 ? (all[0]?.text ?? "") : toText(all, nameOf)
      },
      handleDOMEvents: {
        blur: (_, event) => {
          clearTimeout(pause.current)
          now.current.onSettle?.()
          if (!frame.current?.contains(event.relatedTarget as globalThis.Node)) setAsk(null)
          return false
        },
        focus: (editor) => (setTimeout(() => view.current && look(editor)), false),
      },
      scrollMargin: { top: 40, bottom: 120, left: 0, right: 0 },
      scrollThreshold: { top: 20, bottom: 90, left: 0, right: 0 },
      dispatchTransaction(tr) {
        const was = open.state
        const { state } = was.applyTransaction(tr)
        const wrote = tr.docChanged && !silent.current
        const typing = wrote && was.doc.childCount === state.doc.childCount && !/cut|drop|paste/.test(tr.getMeta("uiEvent") ?? "")
        if (wrote && !typing) now.current.onSettle?.()
        open.updateState(state)
        if (now.current.centred && wrote) centre(open)
        look(open, wrote)
        if (wrote) {
          flushSync(() => now.current.onChange(blocksIn(state.doc), typing))
          clearTimeout(pause.current)
          pause.current = setTimeout(() => now.current.onSettle?.(), 1200)
        }
        draw()
      },
    })
    view.current = open
    draw()
    return () => {
      clearTimeout(pause.current)
      view.current = null
      open.destroy()
    }
  }, [])

  const centre = (open: EditorView) => {
    const scroller = open.dom.closest<HTMLElement>("[data-scrolls]")
    if (!scroller) return
    const { top } = open.coordsAtPos(open.state.selection.from)
    const box = scroller.getBoundingClientRect()
    scroller.scrollTop += top - box.top - box.height * 0.42
  }

  useLayoutEffect(() => {
    const open = view.current
    const tr = open && shownAs(open.state, blocks)
    if (!tr) return
    silent.current = true
    open.dispatch(tr)
    silent.current = false
  }, [blocks])
  useEffect(() => {
    const at = view.current?.hasFocus() ? inAsk() : null
    if (at?.now.phase === "offered") (view.current!.nodeDOM(view.current!.state.selection.$from.before(1)) as HTMLElement | null)?.scrollIntoView({ block: "nearest" })
  }, [asks])
  useEffect(() => {
    const open = view.current
    if (open) open.dispatch(open.state.tr.setMeta("addToHistory", false))
  }, [props.only])
  useEffect(() => {
    if (centred && view.current) (view.current.focus(), centre(view.current))
  }, [centred])

  useImperativeHandle(ref, () => ({
    reveal: (id, focus) => {
      const open = view.current
      if (!open) return
      open.state.doc.forEach((node, spot) => {
        if (node.attrs.ref !== id) return
        if (focus) {
          open.dispatch(open.state.tr.setSelection(TextSelection.create(open.state.doc, spot + 1 + node.content.size)))
          open.focus()
        }
        ;(open.nodeDOM(spot) as HTMLElement).scrollIntoView({ block: focus ? "nearest" : "start" })
      })
    },
    put: (text, atEnd) => {
      const open = view.current
      if (!open) return
      if (atEnd) open.dispatch(open.state.tr.setSelection(TextSelection.atEnd(open.state.doc)))
      open.focus()
      bring(text)
    },
    focus: () => view.current?.focus(),
    end: () => {
      if (send(view.current && endOf(view.current.state))) view.current!.focus()
    },
  }), [])

  let heads = -1
  const order = [...views.current].filter(({ dom }) => dom.isConnected).sort((a, b) => (a.dom.compareDocumentPosition(b.dom) & 4 ? -1 : 1))
  return (
    <div className="cr-page" ref={frame} onPointerOver={(event) => setOver(order.find(({ dom }) => dom.contains(event.target as globalThis.Node)) ?? null)} onPointerLeave={() => setOver(null)}>
      <div ref={place} />
      {order.map((one, i) => {
        const { kind, who, ref, text } = blockOf(one.node)
        if (kind === "head") heads += 1
        return [
          kind === "head" && number && createPortal(<span className="cr-block-number">{number(heads)}</span>, one.aside, `n${i}`),
          kind !== "head" && one === over && ref && mark && createPortal(mark(ref), one.aside, `m${i}`),
          kind === "ask" && createPortal(`@${helper.id}`, one.who, `w${i}`),
          kind === "ask" && ref && createPortal(
            <Options
              now={showing(asks, ref, text)}
              picked={chosen?.id === ref ? chosen.at : null}
              onPicked={(at) => setChosen(at === null ? null : { id: ref, at })}
              nameOf={nameOf}
              isAside={(option) => !!props.aside?.includes(toText(option, nameOf))}
              onUse={(option) => resolve(ref, option)}
              onAside={props.onAside && ((option) => props.onAside!(toText(option, nameOf)))}
              onAgain={() => consult(ref, text, true)}
              onClose={() => resolve(ref, [])}
            />,
            one.under,
            `o${i}`,
          ),
          kind === "said" && who && sayer && createPortal(sayer(who, (next) => (props.onSettle?.(), send(view.current!.state.tr.setNodeAttribute(one.at()!, "who", next)), props.onSettle?.())), one.who, `w${i}`),
        ]
      })}
      {ask && choices.length > 0 && (
        <div className="cr-page-people cr-float body" role="listbox" aria-label="People" style={{ left: ask.x, top: ask.top, bottom: ask.bottom }}>
          {choices.map((one, i) => (
            <div key={one.id ?? "new"} role="option" aria-selected={i === at} className="cr-menu-item" data-highlighted={i === at || undefined} onPointerDown={(event) => (event.preventDefault(), take(one))} onPointerMove={() => setPicked(i)}>
              {one.picture}
              <span>{one.name}</span>
              {one.note && <span className="cr-note small">{one.note}</span>}
            </div>
          ))}
        </div>
      )}
      {bar && (
        <div className="cr-page-bar cr-float" role="toolbar" aria-label="Selection" style={{ left: bar.x, top: bar.y }} onPointerDown={(event) => event.preventDefault()}>
          {bar.kind !== "ask" && <Select look="bare" label="This is" value={bar.kind} options={[{ value: "head", name: props.headName }, { value: "text", name: "What happens" }, ...(props.headFirst && speakers.length ? [{ value: "said", name: "Line" }] : [])]} onChange={(kind) => (send(turn(view.current!.state, kind as BlockKind, kind === "said" ? speakers[0]!.id : null)), view.current!.focus())} />}
          <Button look="bare" icon={<Scissors aria-hidden />} onClick={cut}>Set aside</Button>
        </div>
      )}
    </div>
  )
}
