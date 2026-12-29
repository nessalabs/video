import { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { Editor } from "./editor/editor.tsx"
import { Gallery } from "./gallery/gallery.tsx"
import { Studio } from "./studio/studio.tsx"

type View = "studio" | "components" | "bench"
const shown = (): View => (location.hash === "#components" ? "components" : location.hash === "#bench" ? "bench" : "studio")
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
  const go = (to: View) => {
    location.hash = to === "studio" ? "" : to
    setView(to)
  }
  const onDark = (next: boolean) => {
    document.documentElement.dataset.theme = next ? "dark" : "light"
    setDark(next)
  }
  if (view === "components") return <Gallery dark={dark} onDark={onDark} onEditor={() => go("studio")} onBench={() => go("bench")} />
  if (view === "bench") return <Editor dark={dark} onDark={onDark} onComponents={() => go("components")} />
  return <Studio dark={dark} onDark={onDark} onComponents={() => go("components")} />
}

createRoot(document.getElementById("app")!).render(<App />)
