import { fitProduct, sizeThrough } from "../logic/fit"
import { session } from "../shared/session"
import type { Opening } from "../shared/types"
import { colors, describeVerdict, ghostButton, primaryButton, sizeText, verdictColor } from "../shared/ui"
import { createPlanCanvas, drawPlan } from "./planCanvas"

const EMPTY_TEXT = "Введите ширину, и я скажу, влезет ли."

const numberInput = (placeholder: string, name: string, onChange: () => void) =>
  UIInput({
    placeholder,
    type: "number",
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
    minHeight: 46,
  })
    .named(name)
    .onChange(onChange)

const toNumber = (text: string) => {
  const value = parseFloat(text.replace(",", "."))
  return Number.isFinite(value) && value > 0 ? value : undefined
}

export const planScreen = (onDone: () => void) => {
  const product = session.product!
  let kind: Opening["kind"] = "niche"
  const canvas = createPlanCanvas()

  const verdictText = UIText(EMPTY_TEXT).style({ fontSize: 20, fontWeight: 700, color: colors.ink }).named("plan-verdict")
  const noteText = UIText("").style({ fontSize: 15, color: colors.muted }).named("plan-note")
  const kindLabel = UIText("Куда ставим: ниша").style({ fontSize: 15, color: colors.muted }).named("plan-kind")

  const showEmpty = () => {
    session.opening = null
    session.verdict = null
    verdictText.text = EMPTY_TEXT
    verdictText.style({ color: colors.ink })
    noteText.text = ""
    drawPlan(canvas, product.size, null, null)
  }

  const recalc = () => {
    const width = toNumber(widthInput.value)
    if (width === undefined) {
      showEmpty()
      return
    }
    const opening: Opening = {
      kind,
      width,
      depth: kind === "niche" ? toNumber(depthInput.value) : undefined,
      height: toNumber(heightInput.value),
    }
    const result = fitProduct(product, opening)
    session.opening = opening
    session.verdict = result
    const description = describeVerdict(result, opening)
    verdictText.text = description.title
    verdictText.style({ color: verdictColor(result.fits) })
    noteText.text = description.note
    drawPlan(canvas, sizeThrough(product, opening), opening, result)
  }

  const widthInput = numberInput("Ширина, см", "plan-width", recalc)
  const depthInput = numberInput("Глубина, см", "plan-depth", recalc)
  const heightInput = numberInput("Высота, см", "plan-height", recalc)

  const switchKind = () => {
    kind = kind === "niche" ? "door" : "niche"
    kindLabel.text = kind === "niche" ? "Куда ставим: ниша" : "Проверяем: дверной проём"
    if (kind === "door" && product.packed) kindLabel.text += ` · в упаковке ${sizeText(product.packed)}`
    recalc()
  }

  const done = () => {
    if (!session.verdict) {
      toast("Сначала введите ширину ниши или проёма.")
      return
    }
    onDone()
  }

  drawPlan(canvas, product.size, null, null)

  return UIScreen(
    UIScrollable(
      UIText("Схема сверху").style({ fontSize: 26, fontWeight: 700, color: colors.ink }),
      UIText(`${product.title} · ${sizeText(product.size)}`).style({ fontSize: 15, color: colors.muted }),
      UIRow(kindLabel, ghostButton("Сменить", "plan-switch", switchKind)).style({
        alignItems: "center",
        justifyContent: "space-between",
      }),
      UIRow(...[["Ширина", widthInput], ["Глубина", depthInput], ["Высота", heightInput]].map(([label, input]) =>
        UIColumn(UIText(`${label}, см`).style({ fontSize: 13, color: colors.muted }), input as UIInput)
          .style({ flexBasis: 0, flexGrow: 1, gap: 4 }))).style({ gap: 8 }),
      UIImage(canvas).style({ width: "100%", aspectRatio: 320 / 170, objectFit: "contain", borderRadius: 10 }),
      verdictText,
      noteText,
      primaryButton("Готово", "plan-done", done),
    ).style({ flexGrow: 1, padding: 20, gap: 14 }),
  )
    .style({ backgroundColor: colors.bg, paddingTop: "safe-top", paddingBottom: "safe-bottom" })
    .named("plan")
}
