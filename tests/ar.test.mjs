import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import test from "node:test"
import { createMeasure } from "../src/ar/measure.ts"

globalThis.signal = value => ({ stored: () => ({ value }) })
const src = new URL("../src/", import.meta.url).href
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (context.parentURL?.startsWith(src) && specifier.startsWith(".")) {
      return nextResolve(`${specifier}.ts`, context)
    }
    return nextResolve(specifier, context)
  },
})
const { openFit } = await import("../src/ar/fitScene.ts")
const { newPlanDraft, planScreen } = await import("../src/plan/planScreen.ts")
const { session, startSession } = await import("../src/shared/session.ts")
hooks.deregister()

class FakeNode {
  events = new Map()
  add() {}
  addEventListener(event, run) { this.events.set(event, run) }
}

class FakeScene extends FakeNode {
  static supported = true
  root = new FakeNode()
  hits = []
  captures = []
  closed = 0

  hitTest() {
    const hit = Promise.withResolvers()
    this.hits.push(hit)
    return hit.promise
  }

  capture() {
    const capture = Promise.withResolvers()
    this.captures.push(capture)
    return capture.promise
  }

  addControls() { return { remove() {} } }
  remove() {}
  widgets(...widgets) { this.hud = widgets }
  onBack(run) { this.back = run }
  onClose(run) { this.didClose = run }
  close() { this.closed++ }
}

class FakeCanvas {
  reset() {}
  update() {}
  fillRect() {}
  fillText() {}
  strokeRect() {}
  setLineDash() {}
  measureText(text) { return { width: text.length * 7 } }
}

const ui = (...children) => ({
  children,
  style() { return this },
  named(name) { this.name = name; return this },
  onClick(run) { this.tap = run; return this },
  onChange(run) { this.change = run; return this },
  onSubmit() { return this },
  blur() {},
  value: "",
})
const find = (nodes, name) => {
  for (const node of nodes) {
    if (node.name === name) return node
    const child = find(node.children ?? [], name)
    if (child) return child
  }
}
const point = (x, y = 0, z = 0) => [{ pose: { position: { x, y, z } } }]
const click = scene => scene.events.get("click")({ clientX: 10, clientY: 20 })
const product = { id: "dresser", title: "Комод", category: "other", source: "manual",
  size: { width: 120, depth: 42, height: 78 }, packed: { width: 135, depth: 60, height: 85 } }

const setup = (platform = "android") => {
  const toasts = []
  const bars = []
  const dims = { name: "dims" }
  const result = { name: "result" }
  globalThis.ARScene = FakeScene
  globalThis.device = { platform }
  globalThis.Node = FakeNode
  globalThis.Canvas = FakeCanvas
  globalThis.Material = { unlit: options => options }
  globalThis.Mesh = { sphere: options => options, plane: options => options, box(options) { bars.push(options); return options } }
  globalThis.UIText = globalThis.UIButton = globalThis.UIRow = globalThis.UIWidget = globalThis.UIInput = ui
  globalThis.UIColumn = globalThis.UIScreen = globalThis.UIScrollable = globalThis.UIImage = ui
  globalThis.toast = text => toasts.push(text)
  globalThis.Router = {
    current: dims,
    push(scene) { this.current = scene },
    pop() { this.replace(dims) },
    replace(screen) { const from = this.current; this.current = screen; from.didClose?.() },
  }
  globalThis.Presentable = { get current() { return Router.current } }
  const handlers = { onDone: () => Router.replace(result), onNoAr: () => Router.replace({ name: "plan" }) }
  startSession(product)
  return { toasts, bars, dims, result, handlers }
}

test("AR ignores pending hits across restarts and stops, with one hit in flight per measure", async () => {
  setup()
  const scene = new FakeScene()
  const results = []
  const measure = createMeasure(scene, () => {}, width => results.push(width))
  measure.start()
  const old = click(scene)
  await click(scene)
  assert.equal(scene.hits.length, 1)

  measure.start()
  const first = click(scene)
  scene.hits[0].resolve(point(2))
  scene.hits[1].resolve(point(0))
  await Promise.all([old, first])
  assert.deepEqual(results, [])

  const second = click(scene)
  measure.stop()
  scene.hits[2].resolve(point(1))
  await second
  assert.deepEqual(results, [])
})

test("AR asks for a different edge when the second point would report zero width", async () => {
  const { bars, toasts } = setup()
  const scene = new FakeScene()
  const results = []
  const measure = createMeasure(scene, () => {}, width => results.push(width))
  measure.start()
  for (const x of [0, 0.001, 0.7]) {
    const tapping = click(scene)
    scene.hits.at(-1).resolve(point(x))
    await tapping
  }
  assert.match(toasts[0], /другого края/)
  assert.deepEqual(results, [70])
  assert.equal(measure.active, false)
  assert.equal(bars.length, 1)
  assert.ok(bars[0].eulerAngles.every(Number.isFinite))
})

test("AR on the web falls back even when the plugin is registered", async () => {
  const { handlers, toasts } = setup("web")
  await openFit(product, handlers)
  assert.equal(Router.current.name, "plan")
  assert.match(toasts[0], /В браузере/)
})

test("back during capture leaves the next fitting untouched and a double tap captures once", async () => {
  const { handlers, dims, result } = setup()
  await openFit(product, handlers)
  const scene = Router.current
  const done = find(scene.hud, "fit-done")
  const oldCompletion = done.tap()
  await done.tap()
  assert.equal(scene.captures.length, 1)
  scene.back()
  assert.equal(Router.current, dims)
  await openFit(product, handlers)
  const next = Router.current
  scene.captures[0].resolve(new File([], "old.png"))
  await oldCompletion
  assert.equal(Router.current, next)
  assert.equal(session.photo, null)
  assert.equal(scene.closed, 1)

  const nextCompletion = find(next.hud, "fit-done").tap()
  next.captures[0].resolve(new File([], "new.png"))
  await nextCompletion
  assert.equal(Router.current, result)
  assert.equal(session.photo.name, "new.png")
  assert.equal(next.closed, 1)
})

test("a plan edit preserves the AR source only while the measured opening and width match", () => {
  setup()
  const draft = newPlanDraft()
  draft.niche = { width: "126", depth: "52", height: "91" }
  const original = { kind: "niche", method: "ar", width: 126, depth: 52, height: 91 }
  session.opening = original
  const completed = []
  const plan = planScreen(draft, product, opening => completed.push(opening), () => {}, original)
  const input = name => find(plan.children, `plan-${name}`)

  assert.equal(input("depth").value, "52")
  assert.equal(input("height").value, "91")
  input("height").value = "90"
  input("height").change()
  assert.equal(session.opening, original)
  input("done").tap()
  assert.deepEqual(completed, [{ ...original, height: 90 }])

  input("width").value = "125"
  input("width").change()
  input("done").tap()
  assert.deepEqual(completed[1], { ...original, width: 125, height: 90, method: "manual" })
})
