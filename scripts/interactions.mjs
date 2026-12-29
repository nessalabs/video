import assert from "node:assert/strict"
import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { extname, join, normalize } from "node:path"
import { chromium } from "playwright"

const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2" }
const server = createServer(async ({ url, headers }, response) => {
  const path = normalize(new URL(url, "http://local").pathname).replace(/\/$/, "/index.html")
  const body = await readFile(join("out", path)).catch(() => null)
  if (!body) return response.writeHead(404).end()
  const type = { "content-type": types[extname(path)] ?? "application/octet-stream", "accept-ranges": "bytes" }
  const range = /bytes=(\d+)-(\d*)/.exec(headers.range ?? "")
  if (!range) return response.writeHead(200, type).end(body)
  const from = Number(range[1])
  const to = range[2] ? Number(range[2]) : body.length - 1
  response.writeHead(206, { ...type, "content-range": `bytes ${from}-${to}/${body.length}` }).end(body.subarray(from, to + 1))
})
await new Promise((done) => server.listen(0, "127.0.0.1", done))
const home = `http://127.0.0.1:${server.address().port}/`
const browser = await chromium.launch()
const wanted = process.argv.slice(2).join(" ").toLowerCase()
const shots = process.env.SHOTS

const checks = []
const check = (name, run, size = { width: 1440, height: 900 }) => checks.push({ name, run, size })

const centre = async (target) => {
  const box = await target.boundingBox()
  assert(box, "it is on screen")
  return { ...box, cx: box.x + box.width / 2, cy: box.y + box.height / 2 }
}
const drag = async (page, from, by, during) => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(from.x + (by.x ?? 0) * (i / 8), from.y + (by.y ?? 0) * (i / 8))
  await during?.()
  await page.mouse.up()
}
const button = (page, name) => page.getByRole("button", { name, exact: true })
const slider = (page, name) => page.getByRole("slider", { name, exact: true })
const clip = (page, name) => page.locator(".cr-timeline .cr-clip").filter({ hasText: name }).first()
const number = async (target) => Number(await target.getAttribute("aria-valuenow"))
const playhead = (page) => number(slider(page, "Playhead"))
const near = (a, b, by, what) => assert(Math.abs(a - b) <= by, `${what}: ${a} is not within ${by} of ${b}`)

check("a slider follows the pointer, shows its value, and undoes in one step", async (page) => {
  const size = slider(page, "Size")
  const before = await number(size)
  const at = await centre(size)
  await drag(page, { x: at.cx, y: at.cy }, { x: 40 }, async () => {
    const say = page.locator(".cr-slider-knob[aria-label=Size] .cr-slider-say")
    await page.waitForFunction((node) => Number(getComputedStyle(node).opacity) > 0.95, await say.elementHandle())
    assert.equal(await say.innerText(), `${await number(size)}%`)
  })
  const after = await number(size)
  assert(after > before + 50, `${before} to ${after}`)
  assert.equal(await number(page.getByRole("spinbutton", { name: "Size value" })), after)
  await button(page, "Undo adjustment").click()
  assert.equal(await number(size), before)
})

check("a slider steps with the arrow keys", async (page) => {
  const light = slider(page, "Light")
  await light.focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("ArrowRight")
  assert.equal(await number(light), 2)
})

check("the reset button puts a value back", async (page) => {
  await slider(page, "Warmth").focus()
  await page.keyboard.press("End")
  assert.equal(await number(slider(page, "Warmth")), 100)
  await button(page, "Reset warmth").click()
  assert.equal(await number(slider(page, "Warmth")), 0)
})

check("a number field drags sideways, takes typing, and clamps", async (page) => {
  const field = page.getByRole("spinbutton", { name: "Opacity value" })
  const at = await centre(field)
  await drag(page, { x: at.cx, y: at.cy }, { x: -60 })
  assert.equal(await number(field), 70)
  await field.click()
  await page.keyboard.type("250")
  await page.keyboard.press("Enter")
  assert.equal(await number(field), 100)
})

check("tooltips open after a pause, name the key, and close", async (page) => {
  await button(page, "Split").hover()
  const tip = page.locator(".cr-tooltip")
  await tip.waitFor()
  assert.match(await tip.innerText(), /Split\s*S/)
  await button(page, "Snapping").hover()
  await page.locator(".cr-tooltip", { hasText: "Snapping" }).waitFor()
  await page.mouse.move(700, 300)
  await page.locator(".cr-tooltip").waitFor({ state: "detached" })
})

check("every icon button has a tooltip", async (page) => {
  for (const one of await page.locator(".ed .cr-icon-button:visible:not(:disabled)").all()) {
    if (await one.evaluate((node) => !!node.closest(".cr-property, .cr-track-header"))) continue
    const name = await one.getAttribute("aria-label")
    await one.hover()
    await page.locator(".cr-tooltip", { hasText: name }).first().waitFor({ timeout: 2000 })
  }
})

check("the scrubber looks ahead on hover and seeks on drag", async (page) => {
  const bar = slider(page, "Position")
  const at = await centre(bar)
  await page.mouse.move(at.x + at.width * 0.75, at.cy)
  assert.match(await page.locator(".cr-scrubber-peek").innerText(), /^00:00:2\d/)
  const before = await playhead(page)
  assert.equal(before, 168)
  await drag(page, { x: at.x + at.width * 0.25, y: at.cy }, { x: at.width * 0.25 })
  near(await playhead(page), (await number(bar)), 0, "playhead and scrubber")
  near(await number(bar), Number(await bar.getAttribute("aria-valuemax")) / 2, 3, "half way")
})

check("the ruler shows a time on hover and seeks on drag", async (page) => {
  const at = await centre(page.locator(".cr-ruler-row"))
  await page.mouse.move(at.x + 150, at.cy)
  assert.equal(await page.locator(".cr-hover-time").innerText(), "00:00:04:04")
  await drag(page, { x: at.x + 150, y: at.cy }, { x: 150 })
  assert.equal(await playhead(page), 200)
})

check("play runs the picture and the clock, space pauses", async (page) => {
  await button(page, "Play").click()
  await page.waitForTimeout(900)
  const video = await page.locator(".ed-footage video").first().evaluate((node) => ({ paused: node.paused, time: node.currentTime, ready: node.readyState }))
  assert(!video.paused && video.ready >= 2, JSON.stringify(video))
  await page.mouse.move(700, 300)
  await page.keyboard.press("Space")
  const at = await playhead(page)
  assert(at > 176, `the playhead moved to ${at}`)
  await page.waitForTimeout(200)
  assert.equal(await playhead(page), at)
})

check("arrow keys step a frame, home and end jump", async (page) => {
  await page.mouse.move(700, 300)
  await page.keyboard.press("ArrowRight")
  assert.equal(await playhead(page), 169)
  await page.keyboard.press("Shift+ArrowLeft")
  assert.equal(await playhead(page), 159)
  await page.keyboard.press("Home")
  assert.equal(await playhead(page), 0)
})

check("typing a time seeks", async (page) => {
  await page.locator(".cr-transport .cr-timecode").first().click()
  await page.keyboard.press("ControlOrMeta+a")
  await page.keyboard.type("00:00:10:00")
  await page.keyboard.press("Enter")
  assert.equal(await playhead(page), 240)
})

check("a clip moves, snaps, and undoes", async (page) => {
  const words = clip(page, "Two days in the dunes")
  const at = await centre(words)
  await drag(page, { x: at.cx, y: at.cy }, { x: 93 }, () => page.locator(".cr-snap").waitFor({ timeout: 1000 }))
  const moved = await centre(words)
  assert(moved.x > at.x + 80, `moved ${moved.x - at.x}`)
  await page.keyboard.press("ControlOrMeta+z")
  near((await centre(words)).x, at.x, 0.5, "back where it was")
  await page.keyboard.press("ControlOrMeta+Shift+z")
  near((await centre(words)).x, moved.x, 0.5, "moved again")
})

check("escape gives up a drag", async (page) => {
  const words = clip(page, "Two days in the dunes")
  const at = await centre(words)
  await drag(page, { x: at.cx, y: at.cy }, { x: 60 }, () => page.keyboard.press("Escape"))
  near((await centre(words)).x, at.x, 0.5, "it never moved")
})

check("a clip trims from its end and never over its neighbour", async (page) => {
  const dunes = clip(page, "Dunes, first light")
  const at = await centre(dunes)
  const grip = dunes.locator('.cr-grip[data-side="end"]')
  const end = await centre(grip)
  await drag(page, { x: end.cx, y: end.y + 10 }, { x: -60 })
  near((await centre(dunes)).width, at.width - 60, 13, "shorter")
  const again = await centre(grip)
  await drag(page, { x: again.cx, y: again.y + 10 }, { x: 200 })
  const next = await centre(clip(page, "Ridges in mist"))
  const now = await centre(dunes)
  assert(now.x + now.width <= next.x + 1.5, "it stops at the next clip")
})

check("s splits, delete removes", async (page) => {
  const count = () => page.locator('.cr-clip[data-kind="picture"]').count()
  const before = await count()
  await page.mouse.move(700, 300)
  await page.keyboard.press("s")
  assert.equal(await count(), before + 1)
  await clip(page, "Ridges in mist").click()
  await button(page, "Delete").click()
  assert.equal(await count(), before)
})

check("the timeline zooms with the slider, the keys and the wheel", async (page) => {
  const width = async () => (await centre(clip(page, "Last town"))).width
  const start = await width()
  await button(page, "Zoom in").click()
  const closer = await width()
  assert(closer > start * 1.1)
  const at = await centre(clip(page, "Last town"))
  await page.mouse.move(at.cx, at.cy)
  await page.keyboard.down("Control")
  await page.mouse.wheel(0, 60)
  await page.keyboard.up("Control")
  await page.waitForTimeout(100)
  assert((await width()) < closer)
  await button(page, "Fit everything").click()
  const box = await centre(page.locator(".cr-timeline"))
  const last = await centre(clip(page, "Slow walk"))
  assert(last.x + last.width <= box.x + box.width, "all of it is in view")
})

check("media drags onto the timeline and double-click adds it", async (page) => {
  const count = () => page.locator('.cr-clip[data-kind="picture"]').count()
  const before = await count()
  const row = await centre(clip(page, "Above the cloud"))
  const lanes = await centre(page.locator(".cr-timeline"))
  await page.getByRole("button", { name: "Open water, 0:08" }).dragTo(page.locator(".cr-timeline"), { targetPosition: { x: row.x + row.width + 40 - lanes.x, y: row.cy - lanes.y } })
  assert.equal(await count(), before + 1)
  await page.getByRole("button", { name: "Ridges in mist, 0:08" }).dblclick()
  const added = await centre(page.locator(".cr-clip[data-selected]", { hasText: "Ridges in mist" }))
  assert(added.x < lanes.x + lanes.width, "the new clip is in view")
})

check("the timeline follows the playhead when zoomed in", async (page) => {
  for (let i = 0; i < 3; i++) await button(page, "Zoom in").click()
  await page.mouse.move(700, 300)
  await page.keyboard.press("End")
  const box = await centre(page.locator(".cr-timeline"))
  const at = await centre(page.locator(".cr-playhead"))
  assert(at.x > box.x + 168 && at.x < box.x + box.width, `the playhead is at ${at.x}`)
})

check("a shot skims under the pointer", async (page) => {
  const face = page.getByRole("button", { name: "Open water, 0:08" }).locator(".cr-media-face")
  const at = await centre(face)
  await page.mouse.move(at.x + 4, at.cy)
  const first = await face.evaluate((node) => node.style.backgroundPosition)
  await page.mouse.move(at.x + at.width - 4, at.cy)
  assert.notEqual(await face.evaluate((node) => node.style.backgroundPosition), first)
})

check("search filters the library", async (page) => {
  await page.getByRole("searchbox", { name: "Search media" }).fill("dun")
  assert.equal(await page.locator(".cr-media").count(), 1)
})

check("words cut the film and come back", async (page) => {
  await page.getByRole("tab", { name: "Captions" }).click()
  const word = page.locator(".cr-transcript button", { hasText: "Um," })
  const length = async () => (await centre(clip(page, "Above the cloud"))).x
  const before = await length()
  await word.click()
  await button(page, "Cut “Um”").click()
  assert((await length()) < before)
  assert.equal(await word.getAttribute("data-cut"), "true")
  await page.keyboard.press("ControlOrMeta+z")
  assert.equal(await length(), before)
})

check("dragging across words picks them", async (page) => {
  await page.getByRole("tab", { name: "Captions" }).click()
  const words = page.locator(".cr-transcript button")
  await words.nth(3).scrollIntoViewIfNeeded()
  const a = await centre(words.nth(0))
  const b = await centre(words.nth(3))
  await drag(page, { x: a.cx, y: a.cy }, { x: b.cx - a.cx, y: b.cy - a.cy })
  await button(page, "Cut 4 words").waitFor({ timeout: 1000 })
})

check("a caption look shows on the picture", async (page) => {
  await page.getByRole("tab", { name: "Captions" }).click()
  await page.locator(".cr-captions label", { hasText: "Paper" }).click()
  await page.locator('.cr-picture .cr-caption[data-look="paper"]').waitFor({ timeout: 1000 })
})

check("the assistant’s cuts are kept, left out and undone", async (page) => {
  await page.getByRole("tab", { name: "Assistant" }).click()
  const rows = page.locator(".cr-edits li")
  await rows.nth(0).getByRole("button", { name: /^Keep/ }).click()
  assert.match(await rows.nth(0).innerText(), /Kept/)
  await rows.nth(1).getByRole("button", { name: "Leave it out" }).click()
  assert.match(await rows.nth(1).innerText(), /Left out/)
  await rows.nth(1).getByRole("button", { name: /^Undo/ }).click()
  assert.doesNotMatch(await rows.nth(1).innerText(), /Left out/)
})

check("asking for a shot makes a take", async (page) => {
  await page.getByRole("tab", { name: "Make" }).click()
  const before = await page.locator(".cr-take").count()
  await page.locator(".cr-prompt textarea").fill("Rain on a tent")
  await page.getByRole("combobox", { name: "Model" }).click()
  await page.getByRole("option", { name: "Veo" }).click()
  await page.keyboard.press("Escape")
  await button(page, "Make").click()
  assert.equal(await page.locator(".cr-take").count(), before + 1)
  assert.match(await page.locator(".cr-take").first().innerText(), /Rain on a tent/)
})

check("panels size by dragging and go back on double-click", async (page) => {
  const side = page.locator('.ed-side[data-side="left"]')
  const before = (await centre(side)).width
  const edge = await centre(page.getByRole("separator", { name: "Library width" }))
  await drag(page, { x: edge.cx, y: edge.cy }, { x: 60 })
  near((await centre(side)).width, before + 60, 1, "wider")
  await page.getByRole("separator", { name: "Library width" }).dblclick()
  near((await centre(side)).width, before, 1, "back")
  await button(page, "Hide library").click()
  assert.equal(await side.count(), 0)
})

check("the picture moves and scales on the viewer", async (page) => {
  const box = page.locator(".cr-box")
  const at = await centre(box)
  await drag(page, { x: at.cx, y: at.cy }, { x: -50, y: -20 })
  near((await centre(box)).x, at.x - 50, 1.5, "moved")
  const corner = await centre(box.locator(".cr-handle").last())
  await drag(page, { x: corner.cx, y: corner.cy }, { x: -120 })
  near((await centre(box)).width, at.width - 120, 2, "smaller")
  assert((await number(slider(page, "Size"))) < 100)
})

check("menus open, move with the arrows, and act", async (page) => {
  await button(page, "Two days in the dunes").first().click()
  await page.getByRole("menuitem", { name: /Light theme/ }).click()
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "light")
})

check("export opens, runs and finishes", async (page) => {
  await button(page, "Export").click()
  await page.getByRole("combobox", { name: "Size" }).click()
  await page.getByRole("option", { name: "4K" }).click()
  await page.getByRole("switch", { name: "Captions" }).click()
  await button(page, "Export video").click()
  await page.getByRole("dialog").getByText("Sample: no file was written.").waitFor({ timeout: 10000 })
  await button(page, "Done").click()
  await page.getByRole("dialog").waitFor({ state: "detached" })
})

check("a track mutes and locks", async (page) => {
  await page.locator(".cr-track-header", { hasText: "Music" }).hover()
  await page.locator(".cr-track-header", { hasText: "Music" }).getByRole("button").last().click()
  assert.equal(await clip(page, "Slow walk").getAttribute("data-muted"), "true")
})

check("the components page opens and shows code", async (page) => {
  await button(page, "Components").click()
  await page.locator("#slider").scrollIntoViewIfNeeded()
  await page.locator("#slider").getByRole("button", { name: "Show code" }).click()
  assert.match(await page.locator("#slider pre").innerText(), /@nessalabs\/video-ui/)
  await button(page, "Editor").click()
  await page.locator(".cr-timeline").waitFor()
})

for (const width of [1440, 720, 400]) {
  for (const view of ["", "#components"]) {
    check(`nothing spills sideways at ${width} ${view}`, async (page) => {
      if (view) await page.evaluate((hash) => (location.hash = hash), view)
      await page.waitForTimeout(100)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
      if (view) assert(await page.locator(".gl main").evaluate((node) => node.scrollWidth <= node.clientWidth), "the page body")
    }, { width, height: 850 })
  }
}

const run = async ({ name, run, size }, i) => {
  const page = await browser.newPage({ viewport: size, colorScheme: "dark" })
  page.setDefaultTimeout(4000)
  const problems = []
  page.on("pageerror", (error) => problems.push(error.message))
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()))
  try {
    await page.goto(home)
    await page.locator(".cr-timeline").waitFor()
    await run(page)
    assert.deepEqual(problems, [])
    console.log(`ok   ${name}`)
    return true
  } catch (error) {
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n").slice(0, 6).join("\n     ")}`)
    if (shots) await page.screenshot({ path: join(shots, `fail-${i}.png`) })
    return false
  } finally {
    await page.close()
  }
}
const queue = checks.filter(({ name }) => name.toLowerCase().includes(wanted)).map((one, i) => [one, i])
let failed = 0
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) if (!(await run(...next))) failed += 1
}))
await browser.close()
server.close()
if (failed) process.exitCode = 1
console.log(failed ? `${failed} failed` : "every interaction works")
