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

const cm = (value: number) => String(Number(value.toFixed(1))).replace(".", ",")

const drawDoor = (canvas: Canvas, opening: Opening, placement: Dims, result: Verdict | null, packed: boolean) => {
  const doorHeight = opening.height ?? placement.height
  const scale = Math.min((SIZE - PAD * 2) / Math.max(opening.width, placement.width),
    (HEIGHT - PAD * 2) / Math.max(doorHeight, placement.height))
  const width = opening.width * scale
  const height = doorHeight * scale
  const left = (SIZE - width) / 2
  const floor = HEIGHT - PAD
  const objectWidth = placement.width * scale
  const objectHeight = placement.height * scale
  const objectLeft = (SIZE - objectWidth) / 2
  const isProjection = result?.tiltDeg !== undefined

  canvas.fillStyle = colors.opening
  canvas.fillRect(left, floor - height, width, height)
  if (isProjection) {
    canvas.strokeStyle = colors.ink
    canvas.lineWidth = 2
    canvas.setLineDash([4, 4])
    canvas.strokeRect(objectLeft, floor - objectHeight, objectWidth, objectHeight)
    canvas.setLineDash([])
  } else {
    canvas.fillStyle = productColor(result)
    canvas.fillRect(objectLeft, floor - objectHeight, objectWidth, objectHeight)
  }
  canvas.fillStyle = colors.accent
  canvas.fillRect(left - WALL, floor - height, WALL, height)
  canvas.fillRect(left + width, floor - height, WALL, height)
  if (opening.height !== undefined) canvas.fillRect(left - WALL, floor - height - WALL, width + WALL * 2, WALL)

  const item = packed ? "Упаковка" : "Вещь"
  const label = isProjection ? `Проекция ${packed ? "упаковки" : "вещи"}` : item
  const heightLabel = opening.height === undefined ? "" : ` × ${cm(opening.height)}`
  canvas.fillStyle = colors.ink
  canvas.fillText(`${label} · ${cm(placement.width)} × ${cm(placement.height)} см`, SIZE / 2, 12)
  canvas.fillText(`Проём · ${cm(opening.width)}${heightLabel} см`, SIZE / 2, HEIGHT - 12)
}

export const drawPlan = (canvas: Canvas, size: Dims, opening: Opening | null, result: Verdict | null, packed = false) => {
  canvas.reset()
  canvas.fillStyle = colors.card
  canvas.fillRect(0, 0, SIZE, HEIGHT)
  canvas.fillStyle = colors.line
  for (let x = 8; x < SIZE; x += 12) {
    for (let y = 8; y < HEIGHT; y += 12) canvas.fillRect(x,y,1,1)
  }

  canvas.font = "14px sans-serif"
  canvas.textAlign = "center"
  canvas.textBaseline = "middle"
  if (opening?.kind === "door") {
    drawDoor(canvas, opening, result?.placement ?? size, result, packed)
    canvas.update()
    return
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

  const fullLabel = `${packed ? "Упаковка" : "Вещь"} · ${productWidth} × ${productDepth} см`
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
    const depth = opening.depth === undefined ? "" : ` × ${opening.depth}`
    canvas.fillStyle = colors.ink
    canvas.fillText(`Ниша · ${nicheWidth}${depth} см`, SIZE / 2, HEIGHT - 12)
  }
  canvas.update()
}
