const MARK_RADIUS = 0.02
const LINE = 0.008
const MARK_COLOR = "#ffcc00"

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

const line = (a: Point, b: Point) => {
  const length = distance(a, b)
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
  let points: Point[] = []
  let nodes: Node[] = []

  const clear = () => {
    scene.remove(...nodes)
    nodes = []
    points = []
  }

  const addPoint = (p: Point) => {
    if (points.length === 2) clear()
    points.push(p)
    const dot = mark(p)
    nodes.push(dot)
    scene.add(dot)
    onPoint(points.length)
    if (points.length < 2) return
    const bar = line(points[0], points[1])
    nodes.push(bar)
    scene.add(bar)
    onResult(Math.round(distance(points[0], points[1]) * 100))
  }

  scene.addEventListener("click", async ev => {
    if (!active) return
    const hits = await scene.hitTest(ev.clientX, ev.clientY, "any")
    if (hits.length === 0) {
      toast("Не вижу поверхность. Нажмите на пол у края проёма или поводите телефоном.")
      return
    }
    const p = hits[0].pose.position
    addPoint({ x: p.x, y: p.y, z: p.z })
  })

  return {
    get active() {
      return active
    },
    start() {
      active = true
      clear()
    },
    stop() {
      active = false
    },
    clear,
  }
}
