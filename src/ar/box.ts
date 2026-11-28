import type { Dims } from "../shared/types"

const EDGE = 0.012
const FACE_COLOR = "#2b59d94d"
const EDGE_COLOR = "#ffffff"
const LABEL_BG = "#1c2230"
const LABEL_TEXT = "#ffffff"

const meters = (cm: number) => cm / 100

const edgeMaterial = () => Material.unlit({ color: EDGE_COLOR })

const edge = (size: [number, number, number], position: [number, number, number]) =>
  Mesh.box({ size, position, material: edgeMaterial(), castShadows: false, receiveShadows: false })

const edges = (w: number, h: number, d: number) => {
  const list = []
  for (const y of [0, h]) {
    for (const z of [-d / 2, d / 2]) list.push(edge([w + EDGE, EDGE, EDGE], [0, y, z]))
    for (const x of [-w / 2, w / 2]) list.push(edge([EDGE, EDGE, d + EDGE], [x, y, 0]))
  }
  for (const x of [-w / 2, w / 2]) {
    for (const z of [-d / 2, d / 2]) list.push(edge([EDGE, h, EDGE], [x, h / 2, z]))
  }
  return list
}

const labelCanvas = (text: string) => {
  const canvas = new Canvas(256, 96, { pixelRatio: 2 })
  canvas.fillStyle = LABEL_BG
  canvas.fillRect(0, 0, 256, 96)
  canvas.fillStyle = LABEL_TEXT
  canvas.font = "bold 52px sans-serif"
  canvas.textAlign = "center"
  canvas.textBaseline = "middle"
  canvas.fillText(text, 128, 50)
  return canvas
}

const LABEL_WIDTH = 0.24
const LABEL_HEIGHT = 0.09

const label = (text: string, position: [number, number, number], eulerAngles: [number, number, number]) =>
  Mesh.plane({
    normal: [0, 0, 1],
    material: Material.unlit({ map: labelCanvas(text), doubleSided: true }),
    position,
    eulerAngles,
    scale: [LABEL_WIDTH, LABEL_HEIGHT, 1],
    castShadows: false,
    receiveShadows: false,
  })

const labels = (size: Dims, w: number, h: number, d: number) => [
  label(`${size.width} см`, [0, h + LABEL_HEIGHT, d / 2], [0, 0, 0]),
  label(`${size.depth} см`, [w / 2, h + LABEL_HEIGHT, 0], [0, 90, 0]),
  label(`${size.height} см`, [w / 2 + LABEL_WIDTH / 2 + 0.02, h / 2, d / 2], [0, 0, 0]),
]

export const buildBox = (size: Dims): Node => {
  const w = meters(size.width)
  const h = meters(size.height)
  const d = meters(size.depth)
  const group = new Node()
  group.name = "product-box"
  const faces = Mesh.box({
    size: [w, h, d],
    position: [0, h / 2, 0],
    material: Material.unlit({ color: FACE_COLOR, transparent: true, doubleSided: true }),
    castShadows: false,
    receiveShadows: false,
  })
  group.add(faces, ...edges(w, h, d), ...labels(size, w, h, d))
  return group
}
