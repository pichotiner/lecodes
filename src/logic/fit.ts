import type { Clearance, Dims, Opening, Product, Verdict } from "../shared/types"

export const TIGHT_CM = 3

type Try = { gap: number; rotated: boolean; clearance: Clearance; placement: Dims }

const toTenth = (cm: number) => Math.round(cm * 10) / 10

const better = (a: Try, b: Try) => (b.gap > a.gap ? b : a)

const placementTry = (placement: Dims, opening: Opening, rotated: boolean): Try => {
  let clearance: Clearance = { axis: "width", available: opening.width, needed: placement.width }
  let gap = opening.width - placement.width
  for (const axis of ["depth", "height"] as const) {
    const available = opening[axis]
    if (available === undefined || (axis === "depth" && opening.kind === "door")) continue
    const space = available - placement[axis]
    if (space < gap) {
      gap = space
      clearance = { axis, available, needed: placement[axis] }
    }
  }
  return { gap: toTenth(gap), rotated, placement, clearance }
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

const fitsFor = (gapCm: number): Verdict["fits"] => (gapCm >= TIGHT_CM ? "yes" : gapCm >= 0 ? "tight" : "no")

const noteFor = (fits: Verdict["fits"], gapCm: number, rotated: boolean, kind: Opening["kind"]) => {
  const place = kind === "door" ? "в проём" : "в нишу"
  const turn = rotated ? (kind === "door" ? ", если нести боком или стоймя" : ", если развернуть на 90°") : ""
  if (fits === "yes") return `Влезет ${place}${turn}. Запас ${gapCm} см.`
  if (fits === "tight") return `Впритык${turn}. Запас всего ${gapCm} см, перемерьте рулеткой.`
  return `Не влезет ${place}. Не хватает ${Math.abs(gapCm)} см.`
}

export const verdict = (size: Dims, opening: Opening): Verdict => {
  const tries = opening.kind === "door" ? doorTries(size, opening) : nicheTries(size, opening)
  const upright = tries.filter(t => !t.rotated).reduce(better)
  const best = fitsFor(upright.gap) === "yes" ? upright : tries.reduce(better, upright)
  const gapCm = best.gap === 0 ? 0 : best.gap
  const fits = fitsFor(gapCm)
  return { fits, gapCm, rotated: best.rotated, clearance: best.clearance, placement: best.placement, note: noteFor(fits, gapCm, best.rotated, opening.kind) }
}

export const sizeThrough = (product: Pick<Product, "size" | "packed">, opening: Opening): Dims =>
  opening.kind === "door" && product.packed ? product.packed : product.size

export const fitProduct = (product: Pick<Product, "size" | "packed">, opening: Opening): Verdict =>
  verdict(sizeThrough(product, opening), opening)
