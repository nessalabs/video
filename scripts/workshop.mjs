import { cpSync, rmSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { dirname, resolve } from "node:path"
import { context } from "esbuild"

const raw = {
  name: "raw",
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, ({ path, importer }) => ({ path: resolve(dirname(importer), path.slice(0, -4)), namespace: "raw" }))
    build.onLoad({ filter: /.*/, namespace: "raw" }, async ({ path }) => ({ contents: await readFile(path, "utf8"), loader: "text" }))
  },
}
const once = process.argv.includes("--build")
rmSync("out", { recursive: true, force: true })
cpSync("workshop/index.html", "out/index.html")
cpSync("workshop/footage", "out/footage", { recursive: true })
const workshop = await context({ entryPoints: { app: "workshop/main.tsx" }, bundle: true, format: "esm", outdir: "out", jsx: "automatic", target: "es2022", minify: once, define: { "process.env.NODE_ENV": once ? '"production"' : '"development"' }, plugins: [raw], loader: { ".woff2": "file" }, assetNames: "[name]", logLevel: "info" })
const styles = await context({ entryPoints: { app: "workshop/main.css" }, bundle: true, outdir: "out", minify: once, loader: { ".woff2": "file" }, assetNames: "[name]", logLevel: "info" })
if (once) {
  await Promise.all([workshop.rebuild(), styles.rebuild()])
  await Promise.all([workshop.dispose(), styles.dispose()])
} else {
  await Promise.all([workshop.watch(), styles.watch()])
  const { hosts, port } = await workshop.serve({ servedir: "out", host: "127.0.0.1", port: 4310 })
  console.log(`http://${hosts[0]}:${port}`)
}
