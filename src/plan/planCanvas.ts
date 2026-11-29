import { colors } from "../shared/ui"
import type { Dims, Opening, Verdict } from "../shared/types"

const SIZE = 320
const HEIGHT = 170
const PAD = 28
const WALL = 4
const LABEL_MARGIN = 4

export const createPlanCanvas = () => new Canvas(SIZE, HEIGHT, { pixelRatio: 2 })

const productColor = (result: Verdict | null) => {
  if (!result) return "#7195a3"
  if (result.fits === "yes") return "#8eb8ac"
  if (result.fits === "tight") return "#e7bb88"
  return "#df9d97"
}

export const drawPlan = (canvas: Canvas, size: Dims, opening: Opening | null, result: Verdict | null) => {
  canvas.reset()
  canvas.fillStyle = colors.card
  canvas.fillRect(0, 0, SIZE, HEIGHT)
  canvas.fillStyle = colors.line
  for (let x = 8; x < SIZE; x += 12) {
    for (let y = 8; y < HEIGHT; y += 12) canvas.fillRect(x,y,1,1)
  }

  const turned = result !== null && result.rotated && opening?.kind === "niche"
  const productWidth = result?.placement?.width ?? (turned ? size.depth : size.width)
  const productDepth = result?.placement?.depth ?? (turned ? size.width : size.depth)
  const nicheWidth = opening ? opening.width : productWidth
  const nicheDepth = opening?.depth ?? productDepth

  const scale = Math.min((SIZE-PAD*2)/Math.max(nicheWidth,productWidth), (HEIGHT-PAD*2)/Math.max(nicheDepth,productDepth))
  const nicheLeft = (SIZE - nicheWidth * scale) / 2
  const top = PAD

  if (opening) {
    canvas.fillStyle = colors.opening
    canvas.fillRect(nicheLeft, top, nicheWidth * scale, nicheDepth * scale)
    canvas.fillStyle = colors.accent
    canvas.fillRect(nicheLeft - WALL, top - WALL, WALL, nicheDepth * scale + WALL)
    canvas.fillRect(nicheLeft + nicheWidth * scale, top - WALL, WALL, nicheDepth * scale + WALL)
    canvas.fillRect(nicheLeft - WALL, top - WALL, nicheWidth * scale + WALL * 2, WALL)
  }

  canvas.fillStyle = productColor(result)
  canvas.fillRect((SIZE - productWidth * scale) / 2, top, productWidth * scale, productDepth * scale)

  canvas.font = "14px sans-serif"
  canvas.textAlign = "center"
  canvas.textBaseline = "middle"
  const fullLabel = `Вещь · ${productWidth} × ${productDepth} см`
  const shortLabel = `${productWidth} × ${productDepth}`
  const roomInside = productWidth * scale - LABEL_MARGIN * 2
  const fits = (text: string) => canvas.measureText(text).width <= roomInside
  if (fits(fullLabel) || fits(shortLabel)) {
    canvas.fillStyle = "#101d25"
    canvas.fillText(fits(fullLabel) ? fullLabel : shortLabel, SIZE / 2, top + (productDepth * scale) / 2)
  } else {
    canvas.fillStyle = colors.ink
    canvas.fillText(fullLabel, SIZE / 2, top - WALL - 10)
  }
  if (opening) {
    const what = opening.kind === "door" ? "Проём" : "Ниша"
    const depth = opening.depth === undefined ? "" : ` × ${opening.depth}`
    canvas.fillStyle = colors.ink
    canvas.fillText(`${what} · ${nicheWidth}${depth} см`, SIZE / 2, HEIGHT - 12)
  }
  canvas.update()
}
