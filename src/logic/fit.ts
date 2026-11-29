import type { Clearance, Dims, Opening, Product, Verdict } from "../shared/types"

export const TIGHT_CM = 3

type Try = { gap: number; rotated: boolean; clearance: Clearance; placement: Dims; tiltDeg?: number }

const toTenth = (cm: number) => Math.round(cm * 10) / 10

const trimFloatNoise = (value: number) => Number(value.toFixed(10))

const better = (a: Try, b: Try) => (b.gap > a.gap ? b : a)

const placementTry = (placement: Dims, opening: Opening, rotated: boolean): Try => {
  let clearance: Clearance = { axis: "width", available: opening.width, needed: placement.width }
  let gap = trimFloatNoise(opening.width - placement.width)
  for (const axis of ["depth", "height"] as const) {
    const available = opening[axis]
    if (available === undefined || (axis === "depth" && opening.kind === "door")) continue
    const space = trimFloatNoise(available - placement[axis])
    if (space < gap) {
      gap = space
      clearance = { axis, available, needed: placement[axis] }
    }
  }
  return { gap, rotated, placement, clearance }
}

const nicheTries = (size: Dims, opening: Opening): Try[] => {
  const straight = placementTry(size, opening, false)
  if (opening.depth === undefined) return [straight]
  return [straight, placementTry({ width: size.depth, depth: size.width, height: size.height }, opening, true)]
}

const doorTries = (size: Dims, opening: Opening): Try[] => {
  const sides = [size.width, size.depth, size.height]
  const upright = 2
  const tries: Try[] = []
  for (let across = 0; across < sides.length; across++) {
    for (let up = 0; up < sides.length; up++) {
      if (across === up) continue
      const placement = { width: sides[across], depth: sides[3 - across - up], height: sides[up] }
      tries.push(placementTry(placement, opening, up !== upright))
    }
  }
  return tries
}

const doorTilts = (size: Dims, opening: Opening): Try[] => {
  if (opening.height === undefined) return []
  const sides = [size.width, size.depth, size.height]
  const openingDifference = opening.width - opening.height
  const tries: Try[] = []
  for (let depth = 0; depth < sides.length; depth++) {
    const horizontal = sides[(depth + 1) % sides.length]
    const vertical = sides[(depth + 2) % sides.length]
    const sideDifference = horizontal - vertical
    if (Math.abs(openingDifference) >= Math.abs(sideDifference)) continue
    const angle = Math.acos(openingDifference / sideDifference / Math.SQRT2) - Math.PI / 4
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    const projection = {
      width: trimFloatNoise(horizontal * cos + vertical * sin),
      depth: sides[depth],
      height: trimFloatNoise(horizontal * sin + vertical * cos),
    }
    tries.push({ ...placementTry(projection, opening, true), tiltDeg: trimFloatNoise(angle * 180 / Math.PI) })
  }
  return tries
}

const fitsFor = (gap: number): Verdict["fits"] => (gap < 0 ? "no" : toTenth(gap) >= TIGHT_CM ? "yes" : "tight")

const noteFor = (fits: Verdict["fits"], gapCm: number, rotated: boolean, kind: Opening["kind"], tiltDeg?: number) => {
  const place = kind === "door" ? "в проём" : "в нишу"
  const turn = tiltDeg !== undefined ? ", если наклонить в плоскости проёма"
    : rotated ? (kind === "door" ? ", если нести боком или стоймя" : ", если развернуть на 90°") : ""
  const amount = gapCm !== 0 && Math.abs(gapCm) < 0.1 ? "менее 0,1" : String(Math.abs(gapCm)).replace(".", ",")
  if (fits === "yes") return `Влезет ${place}${turn}. Запас ${amount} см.`
  if (fits === "tight") return `Впритык${turn}. Запас ${amount} см, перемерьте рулеткой.`
  return `Не влезет ${place}. Не хватает ${amount} см.`
}

export const verdict = (size: Dims, opening: Opening): Verdict => {
  const tries = opening.kind === "door" ? doorTries(size, opening) : nicheTries(size, opening)
  const upright = tries.filter(t => !t.rotated).reduce(better)
  const aligned = fitsFor(upright.gap) === "yes" ? upright : tries.reduce(better, upright)
  const best = opening.kind === "door" && fitsFor(aligned.gap) !== "yes" ? doorTilts(size, opening).reduce(better, aligned) : aligned
  const gapCm = toTenth(best.gap) || best.gap
  const fits = fitsFor(best.gap)
  return {
    fits, gapCm, rotated: best.rotated, clearance: best.clearance, placement: best.placement,
    ...(best.tiltDeg === undefined ? {} : { tiltDeg: best.tiltDeg }),
    note: noteFor(fits, gapCm, best.rotated, opening.kind, best.tiltDeg),
  }
}

export const sizeThrough = (product: Pick<Product, "size" | "packed">, opening: Opening): Dims =>
  opening.kind === "door" && product.packed ? product.packed : product.size

export const fitProduct = (product: Pick<Product, "size" | "packed">, opening: Opening): Verdict =>
  verdict(sizeThrough(product, opening), opening)
