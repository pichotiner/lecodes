import { fitProduct, sizeThrough } from "../logic/fit"
import { backHeading } from "../screens/collectionUi"
import type { Opening, Product, Verdict } from "../shared/types"
import { colors, pageStyle, describeVerdict, primaryButton, sizeText, verdictColor } from "../shared/ui"
import { createPlanCanvas, drawPlan } from "./planCanvas"

const EMPTY_TEXT = "Введите ширину, и я скажу, влезет ли."

const numberInput = (placeholder: string, name: string, onChange: () => void) =>
  UIInput({
    placeholder,
    type: "number",
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.control,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
    minHeight: 46,
  })
    .named(name)
    .onChange(onChange)

const MIN_CM = 0.1
const MAX_CM = 1000

type Reading = { value?: number; error?: string }

const readCentimeters = (label: string, text: string): Reading => {
  if (text.trim() === "") return {}
  const value = Number(text.trim().replace(",", "."))
  if (!Number.isFinite(value) || value < MIN_CM || value > MAX_CM) {
    return { error: `${label}: укажите число от 0,1 до 1000 см.` }
  }
  return { value }
}

export const newPlanDraft = () => ({
  kind: "niche" as Opening["kind"],
  niche: { width: "", depth: "", height: "" },
  door: { width: "", depth: "", height: "" },
})

export const planScreen = (draft: ReturnType<typeof newPlanDraft>, product: Product,
  onDone: (opening: Opening, verdict: Verdict) => void, back: () => void, measured?: Opening) => {
  const canvas = createPlanCanvas()

  const verdictText = UIText(EMPTY_TEXT).style({ fontSize: 20, fontWeight: 700, color: colors.ink }).named("plan-verdict")
  const noteText = UIText("").style({ fontSize: 15, color: colors.muted }).named("plan-note")
  const productLabel = UIText("").style({ fontSize: 15, color: colors.muted }).named("plan-kind")

  let inputError: string | null = null
  let opening: Opening | null = null
  let result: Verdict | null = null
  const packedForDoor = () => draft.kind === "door" ? product.packed : undefined
  const drawUnmeasured = () => {
    const packed = packedForDoor()
    drawPlan(canvas, packed ?? product.size, null, null, !!packed)
  }

  const showError = (message: string) => {
    opening = null
    result = null
    verdictText.text = message
    verdictText.style({ color: colors.bad })
    noteText.text = ""
    drawUnmeasured()
  }

  const showEmpty = () => {
    opening = null
    result = null
    verdictText.text = EMPTY_TEXT
    verdictText.style({ color: colors.ink })
    noteText.text = ""
    drawUnmeasured()
  }

  const recalc = () => {
    draft[draft.kind] = { width: widthInput.value, depth: depthInput.value, height: heightInput.value }
    const width = readCentimeters("Ширина", widthInput.value)
    const depth = draft.kind === "niche" ? readCentimeters("Глубина", depthInput.value) : {}
    const height = readCentimeters("Высота", heightInput.value)
    inputError = width.error ?? depth.error ?? height.error ?? null
    if (inputError) {
      showError(inputError)
      return
    }
    if (width.value === undefined) {
      showEmpty()
      return
    }
    opening = {
      kind: draft.kind,
      method: measured?.method === "ar" && measured.kind === draft.kind && measured.width === width.value ? "ar" : "manual",
      width: width.value,
      depth: depth.value,
      height: height.value,
    }
    result = fitProduct(product, opening)
    const description = describeVerdict(result, opening, product)
    verdictText.text = description.title
    verdictText.style({ color: verdictColor(result.fits) })
    noteText.text = [description.note, description.details].filter(Boolean).join("\n")
    drawPlan(canvas, sizeThrough(product, opening), opening, result, !!packedForDoor())
  }

  const widthInput = numberInput("Ширина, см", "plan-width", recalc)
  const depthInput = numberInput("Глубина, см", "plan-depth", recalc)
  const heightInput = numberInput("Высота, см", "plan-height", recalc)

  heightInput.style({ enterKey: "done" }).onSubmit(() => heightInput.blur())

  const column = (label: string, input: UIInput) =>
    UIColumn(UIText(label).style({ fontSize: 13, color: colors.muted }), input).style({ flexBasis: 0, flexGrow: 1, gap: 4 })
  const depthField = column("Глубина, см", depthInput)
  const segment = (label: string, option: Opening["kind"]) => {
    const text = UIText(label).style({ fontSize: 15, fontWeight: 600 })
    const button = UIButton(text).named(`plan-${option}`).onClick(() => {
      if (draft.kind === option) return
      widthInput.blur()
      depthInput.blur()
      heightInput.blur()
      draft.kind = option
      displayKind()
    })
    button.style({ flexGrow: 1, flexBasis: 0, minHeight: 44, borderRadius: 20 })
    return { button, paint: () => {
      button.style({ backgroundColor: draft.kind === option ? colors.primary : colors.card })
      text.style({ color: draft.kind === option ? colors.bg : colors.muted })
    } }
  }
  const niche = segment("Ниша", "niche")
  const door = segment("Дверной проём", "door")

  const displayKind = () => {
    const values = draft[draft.kind]
    widthInput.value = values.width
    depthInput.value = values.depth
    heightInput.value = values.height
    depthField.style({ display: draft.kind === "niche" ? "flex" : "none" })
    niche.paint()
    door.paint()
    productLabel.text = draft.kind === "door" && product.packed
      ? `${product.title} · в упаковке ${sizeText(product.packed)}`
      : `${product.title} · ${sizeText(product.size)}`
    recalc()
  }

  const done = () => {
    if (!opening || !result) {
      toast(inputError ?? "Сначала введите ширину ниши или проёма.")
      return
    }
    onDone(opening, result)
  }

  displayKind()
  return UIScreen(
    UIScrollable(
      backHeading("Схема примерки", "plan-back", back),
      productLabel,
      UIRow(niche.button, door.button).style({ gap: 4, padding: 3, backgroundColor: colors.card, borderRadius: 23 }),
      UIRow(column("Ширина, см", widthInput), depthField, column("Высота, см", heightInput)).style({ gap: 8 }),
      primaryButton("К результату", "plan-done", done),
      verdictText,
      noteText,
      UIImage(canvas).style({ width: "100%", aspectRatio: 320 / 170, objectFit: "contain", borderRadius: 10 }),
    ).style({ flexGrow: 1, flexBasis: 0, minHeight: 0, paddingHorizontal: 20, paddingVertical: 12, gap: 10 }),
  )
    .style(pageStyle())
    .named("plan")
}
