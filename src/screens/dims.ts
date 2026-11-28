import type { Product } from "../shared/types"
import { colors, ghostButton, primaryButton } from "../shared/ui"

const field = (label: string, name: string, value: string, type: "text" | "number") => {
  const input = UIInput({
    type,
    placeholder: label,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
  }).named(name)
  input.value = value
  const row = UIColumn(UIText(label).style({ fontSize: 13, color: colors.muted }), input).style({ gap: 4 })
  return { input, row }
}

const toCm = (text: string) => {
  const value = parseFloat(text.replace(",", "."))
  return Number.isFinite(value) && value > 0 && value <= 1000 ? Math.round(value * 10) / 10 : undefined
}

const show = (value: number | undefined) => (value === undefined ? "" : String(value))

export const dimsScreen = (draft: Product | null, onFit: (product: Product) => void, onPlan: (product: Product) => void) => {
  const title = field("Название", "dims-title", draft?.title ?? "", "text")
  const width = field("Ширина, см", "dims-width", show(draft?.size.width), "number")
  const depth = field("Глубина, см", "dims-depth", show(draft?.size.depth), "number")
  const height = field("Высота, см", "dims-height", show(draft?.size.height), "number")

  const read = (): Product | null => {
    const size = { width: toCm(width.input.value), depth: toCm(depth.input.value), height: toCm(height.input.value) }
    if (size.width === undefined || size.depth === undefined || size.height === undefined) {
      toast("Заполните ширину, глубину и высоту в сантиметрах.")
      return null
    }
    return {
      id: draft?.id ?? `manual-${Date.now()}`,
      title: title.input.value.trim() || "Моя вещь",
      category: draft?.category ?? "other",
      source: draft?.source ?? "manual",
      url: draft?.url,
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
      UIText("Размеры").style({ fontSize: 26, fontWeight: 700, color: colors.ink }),
      UIText("Проверьте и поправьте, если нужно.").style({ fontSize: 15, color: colors.muted }),
      title.row,
      width.row,
      depth.row,
      height.row,
      primaryButton("Примерить в комнате", "dims-fit", go(onFit)),
      ghostButton("Проверить по размерам ниши", "dims-plan", go(onPlan)),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style({ backgroundColor: colors.bg, paddingTop: "safe-top", paddingBottom: "safe-bottom" })
    .named("dims")
}
