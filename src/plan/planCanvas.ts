import type { Dims, Opening, Verdict } from "../shared/types"

const SIZE = 320
const PAD = 28
const WALL = 4

export const createPlanCanvas = () => new Canvas(SIZE, SIZE, { pixelRatio: 2 })

const productColor = (result: Verdict | null) => {
  if (!result) return "#2b59d9cc"
  if (result.fits === "yes") return "#1f7a4dcc"
  if (result.fits === "tight") return "#c98a00cc"
  return "#b23a3acc"
}

export const drawPlan = (canvas: Canvas, size: Dims, opening: Opening | null, result: Verdict | null) => {
  canvas.reset()
  canvas.fillStyle = "#ffffff"
  canvas.fillRect(0, 0, SIZE, SIZE)

  const turned = result !== null && result.rotated && opening?.kind === "niche"
  const productWidth = turned ? size.depth : size.width
  const productDepth = turned ? size.width : size.depth
  const nicheWidth = opening ? opening.width : productWidth
  const nicheDepth = opening?.depth ?? productDepth

  const scale = (SIZE - PAD * 2) / Math.max(nicheWidth, nicheDepth, productWidth, productDepth)
  const nicheLeft = (SIZE - nicheWidth * scale) / 2
  const top = PAD

  if (opening) {
    canvas.fillStyle = "#eef2fd"
    canvas.fillRect(nicheLeft, top, nicheWidth * scale, nicheDepth * scale)
    canvas.fillStyle = "#1c2230"
    canvas.fillRect(nicheLeft - WALL, top - WALL, WALL, nicheDepth * scale + WALL)
    canvas.fillRect(nicheLeft + nicheWidth * scale, top - WALL, WALL, nicheDepth * scale + WALL)
    canvas.fillRect(nicheLeft - WALL, top - WALL, nicheWidth * scale + WALL * 2, WALL)
  }

  canvas.fillStyle = productColor(result)
  canvas.fillRect((SIZE - productWidth * scale) / 2, top, productWidth * scale, productDepth * scale)

  canvas.fillStyle = "#1c2230"
  canvas.font = "14px sans-serif"
  canvas.textAlign = "center"
  canvas.textBaseline = "middle"
  canvas.fillText(`${productWidth} × ${productDepth} см`, SIZE / 2, top + (productDepth * scale) / 2)
  if (opening) {
    const what = opening.kind === "door" ? "проём" : "ниша"
    canvas.fillText(`${what} ${nicheWidth} см`, SIZE / 2, SIZE - 12)
  }
  canvas.update()
}
