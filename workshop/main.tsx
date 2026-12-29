import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { Editor } from "./editor/editor.tsx"
import { Gallery } from "./gallery/gallery.tsx"

const shown = () => (location.hash === "#components" ? "components" : "editor")
const isDark = () => {
  const theme = document.documentElement.dataset.theme
  return theme ? theme === "dark" : !matchMedia("(prefers-color-scheme: light)").matches
}

function App() {
  const [view, setView] = useState(shown)
  const [dark, setDark] = useState(isDark)
  useEffect(() => {
    const onHash = () => setView(shown())
    addEventListener("hashchange", onHash)
    const watcher = new MutationObserver(() => setDark(isDark()))
    watcher.observe(document.documentElement, { attributeFilter: ["data-theme"] })
    return () => {
      removeEventListener("hashchange", onHash)
      watcher.disconnect()
    }
  }, [])
  const go = (to: "editor" | "components") => {
    location.hash = to
    setView(to)
  }
  const onDark = (next: boolean) => {
    document.documentElement.dataset.theme = next ? "dark" : "light"
    setDark(next)
  }
  return view === "editor" ? <Editor dark={dark} onDark={onDark} onComponents={() => go("components")} /> : <Gallery dark={dark} onDark={onDark} onEditor={() => go("editor")} />
}

createRoot(document.getElementById("app")!).render(<App />)
