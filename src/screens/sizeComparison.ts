import { fitProduct } from "../logic/fit"
import type { Dims, Opening, Product, Verdict } from "../shared/types"
import { colors } from "../shared/ui"
import { copy } from "./collectionUi"

const axes: [keyof Dims, string][] = [["width", "Ширина"], ["depth", "Глубина"], ["height", "Высота"]]
const formatCm = (value: number) => String(value).replace(".", ",")

export const sizeComparison = (product: Product, opening: Opening, verdict?: Verdict) => {
  const table = UIColumn().named("size-comparison").style({ gap: 6 })
  let placement = verdict?.placement
  if (!placement && verdict) {
    const previous = fitProduct(product, opening)
    if (previous.gapCm === verdict.gapCm && previous.rotated === verdict.rotated && previous.fits === verdict.fits) {
      placement = previous.placement
    }
  }
  if (!placement) {
    table.append(copy(opening.kind === "door" ? "Замер двери" : "Замер ниши", 16, true))
    for (const [axis, label] of axes) {
      const available = opening[axis]
      if (available !== undefined) table.append(copy(`${label} ${formatCm(available)} см`))
    }
    return table
  }
  const row = (cells: string[], header = false) => UIRow(...cells.map((cell, index) =>
    copy(cell, header ? 13 : 15, !header).style({
      flexGrow: 1, flexBasis: 0, textAlign: index === 0 ? "left" : "right",
    })
  )).style({ paddingVertical: 5, borderBottomWidth: 1, borderColor: colors.line })
  const packed = opening.kind === "door" && product.packed
  table.append(copy("Сравнение размеров, см", 16, true))
  table.append(row(["", packed ? "Упаковка" : "Вещь", opening.kind === "door" ? "Дверь" : "Ниша", "Разница"], true))
  for (const [axis, label] of axes) {
    const available = opening[axis]
    if (available === undefined || (opening.kind === "door" && axis === "depth")) continue
    const gap = Math.round((available - placement[axis]) * 10) / 10
    table.append(row([label, formatCm(placement[axis]), formatCm(available), (gap > 0 ? "+" : "") + formatCm(gap)]))
  }
  return table
}
