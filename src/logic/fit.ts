import type { Dims, Opening, Verdict } from "../shared/types"

const TIGHT_CM = 3

type Try = { gap: number; rotated: boolean }

const better = (a: Try, b: Try) => (b.gap > a.gap ? b : a)

const nicheTries = (size: Dims, opening: Opening): Try[] => {
  const heightGap = opening.height === undefined ? Infinity : opening.height - size.height
  const depthLimit = opening.depth === undefined ? Infinity : opening.depth
  const straight = Math.min(opening.width - size.width, depthLimit - size.depth, heightGap)
  const turned = Math.min(opening.width - size.depth, depthLimit - size.width, heightGap)
  return [
    { gap: straight, rotated: false },
    { gap: turned, rotated: true },
  ]
}

const doorTries = (size: Dims, opening: Opening): Try[] => {
  const doorHeight = opening.height === undefined ? Infinity : opening.height
  const sides = [size.width, size.depth, size.height]
  const tries: Try[] = []
  for (let across = 0; across < 3; across++) {
    for (let up = 0; up < 3; up++) {
      if (across === up) continue
      const gap = Math.min(opening.width - sides[across], doorHeight - sides[up])
      const rotated = !(across !== 2 && up === 2)
      tries.push({ gap, rotated })
    }
  }
  return tries
}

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
  const best = upright.gap >= TIGHT_CM ? upright : tries.reduce(better)
  const gapCm = Math.round(best.gap * 10) / 10
  const fits = best.gap >= TIGHT_CM ? "yes" : best.gap >= 0 ? "tight" : "no"
  return { fits, gapCm, rotated: best.rotated, note: noteFor(fits, gapCm, best.rotated, opening.kind) }
}
