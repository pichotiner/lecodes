import type { Product } from "../shared/types"
import { colors, pageStyle } from "../shared/ui"
import { action, backHeading } from "./collectionUi"
import { divider } from "../shared/plate"
import type { InputSource } from "./add"

const field = (label: string, name: string, value: string, type: "text" | "number") => {
  const input = UIInput({
    type,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.control,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
  }).named(name)
  input.value = value
  const error = UIText("").style({ display: "none", fontSize: 14, color: colors.bad }).named(`${name}-error`)
  const setError = (message: string) => {
    error.text = message
    error.style({ display: message ? "flex" : "none" })
    input.style({ borderColor: message ? colors.bad : colors.control })
  }
  input.onChange(() => setError(""))
  const row = UIColumn(UIText(label).style({ fontSize: 13, color: colors.muted }), input, error).style({ gap: 4 })
  return { input, row, setError }
}

const toCm = (text: string) => {
  const normalized = text.trim().replace(",", ".")
  const value = Number(normalized)
  return /^\d*\.?\d+$/.test(normalized) && value >= 0.1 && value <= 1000 ? Math.round(value * 10) / 10 : undefined
}

const show = (value: number | undefined) => (value === undefined ? "" : String(value))

export const dimsScreen = (product: Product | null, onFit: (product: Product) => void, onPlan: (product: Product) => void, back: () => void, source?: InputSource) => {
  const draft = source?.suggested ?? product
  const title = field("Название", "dims-title", draft?.title ?? "", "text")
  const width = field("Ширина, см", "dims-width", show(draft?.size.width), "number")
  const depth = field("Глубина, см", "dims-depth", show(draft?.size.depth), "number")
  const height = field("Высота, см", "dims-height", show(draft?.size.height), "number")

  title.input.style({ enterKey: "next" }).onSubmit(() => width.input.focus())
  width.input.style({ enterKey: "next" }).onSubmit(() => depth.input.focus())
  depth.input.style({ enterKey: "next" }).onSubmit(() => height.input.focus())
  height.input.style({ enterKey: "done" }).onSubmit(() => height.input.blur())

  const read = (): Product | null => {
    const size = { width: toCm(width.input.value), depth: toCm(depth.input.value), height: toCm(height.input.value) }
    if (size.width === undefined || size.depth === undefined || size.height === undefined) {
      const explain = (f: typeof width, n: number | undefined, dim: string) =>
        f.setError(n !== undefined ? "" : f.input.value.trim() ? `${dim}: укажите число от 0,1 до 1000 см.` : `${dim}: укажите размер в сантиметрах.`)
      explain(width, size.width, "Ширина")
      explain(depth, size.depth, "Глубина")
      explain(height, size.height, "Высота")
      return null
    }
    return {
      id: product?.id ?? `manual-${Date.now()}`,
      title: title.input.value.trim() || "Моя вещь",
      category: draft?.category ?? "other",
      source: draft?.source ?? (source?.url ? "link" : source?.image ? "photo" : "manual"),
      url: draft?.url ?? source?.url,
      packed: draft?.packed,
      size: { width: size.width, depth: size.depth, height: size.height },
    }
  }

  const go = (next: (product: Product) => void) => () => {
    const product = read()
    if (product) next(product)
  }

  return UIScreen(
    UIScrollable(
      backHeading("Размеры вещи", "dims-back", back),
      divider(),
      ...(source?.image ? [UIImage(source.image).style({ width: "100%", height: 150, objectFit: "contain" })] : []),
      ...(source?.url ? [UIText(draft?.url ?? source.url).style({ fontSize: 14, color: colors.muted })] : []),
      ...(source?.suggested ? [
        UIText(source.suggested.foundWhere || "Источник указан в карточке товара").style({ fontSize: 14, color: colors.muted }).named("dims-origin"),
        UIText(`Уверенность ИИ: ${Math.round(source.suggested.confidence * 100)}%`).style({ fontSize: 14, color: colors.muted }).named("dims-confidence"),
      ] : []),
      UIText("Укажите размеры в сантиметрах. Перед примеркой сверьте их с карточкой товара или рулеткой.").style({ fontSize: 15, color: colors.muted }),
      title.row,
      width.row,
      depth.row,
      height.row,
    ).style({ flexGrow: 1, flexBasis: 0, minHeight: 0, paddingHorizontal: 16, paddingVertical: 12, gap: 10 }),
    UIColumn(
      action("Примерить с камерой", "dims-fit", go(onFit), true),
      action("Проверить без камеры", "dims-plan", go(onPlan)),
    ).style({ paddingHorizontal: 16, paddingVertical: 8, gap: 6, flexShrink: 0 }),
  )
    .style(pageStyle())
    .named("dims")
}
