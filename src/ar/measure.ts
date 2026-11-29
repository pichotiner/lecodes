const MARK_RADIUS = 0.02
const LINE = 0.008
const MARK_COLOR = "#ffcc00"
const MAX_WIDTH_CM = 1000

type Point = { x: number; y: number; z: number }

export type Measure = {
  readonly active: boolean
  start(): void
  stop(): void
  clear(): void
}

const mark = (p: Point) =>
  Mesh.sphere({
    radius: MARK_RADIUS,
    position: [p.x, p.y, p.z],
    material: Material.unlit({ color: MARK_COLOR, depthTest: false }),
    renderPriority: 7,
    castShadows: false,
  })

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

const line = (a: Point, b: Point, length: number) => {
  const yaw = (Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI
  const pitch = (-Math.asin((b.y - a.y) / length) * 180) / Math.PI
  return Mesh.box({
    size: [LINE, LINE, length],
    position: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2],
    eulerAngles: [pitch, yaw, 0],
    material: Material.unlit({ color: MARK_COLOR, depthTest: false }),
    renderPriority: 7,
    castShadows: false,
  })
}

export const createMeasure = (
  scene: ARScene,
  onPoint: (count: number) => void,
  onResult: (centimeters: number) => void,
): Measure => {
  let active = false
  let run = 0
  let pending = false
  let points: Point[] = []
  let nodes: Node[] = []

  const clear = () => {
    scene.remove(...nodes)
    nodes = []
    points = []
  }

  const addPoint = (p: Point) => {
    points.push(p)
    const dot = mark(p)
    nodes.push(dot)
    scene.add(dot)
    onPoint(points.length)
  }

  scene.addEventListener("click", async ev => {
    if (!active || pending) return
    const ticket = run
    pending = true
    const hits = await scene.hitTest(ev.clientX, ev.clientY, "any").catch(() => [])
    if (!active || ticket !== run) return
    pending = false
    const p = hits[0]?.pose.position
    if (!p || ![p.x, p.y, p.z].every(Number.isFinite)) {
      toast("Не вижу поверхность. Нажмите на пол у края проёма или поводите телефоном.")
      return
    }
    const point = { x: p.x, y: p.y, z: p.z }
    const first = points[0]
    if (!first) {
      addPoint(point)
      return
    }
    const length = distance(first, point)
    const centimeters = Math.round(length * 100)
    if (centimeters < 1 || centimeters > MAX_WIDTH_CM) {
      toast("Нажмите на пол у другого края проёма. Ширина должна быть от 1 до 1000 см.")
      return
    }
    const bar = line(first, point, length)
    addPoint(point)
    nodes.push(bar)
    scene.add(bar)
    active = false
    onResult(centimeters)
  })

  return {
    get active() {
      return active
    },
    start() {
      run++
      pending = false
      active = true
      clear()
    },
    stop() {
      run++
      pending = false
      active = false
    },
    clear,
  }
}
