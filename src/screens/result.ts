import { sizeComparison } from "./sizeComparison"
import { save } from "../../server/fittings.server"
import { session } from "../shared/session"
import { divider, plate } from "../shared/plate"
import { fitProduct, sizeThrough } from "../logic/fit"
import { copy, groupStyle, heading } from "./collectionUi"
import { dimensionField } from "./dimensionField"
import { pageStyle, colors, measureSource, describeVerdict, ghostButton, primaryButton, sizeText, verdictColor } from "../shared/ui"

const newRequestId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`

export const resultScreen = (onAgain: () => void, onHome: () => void, editOpening?: () => void) => {
  const product = session.product!
  let result = session.verdict
  let opening = session.opening
  const arOpening = opening?.method === "ar" ? opening : null
  const depth = arOpening?.kind === "niche" ? dimensionField("Глубина ниши", "result-depth", arOpening.depth) : null
  const height = arOpening ? dimensionField(arOpening.kind === "door" ? "Высота проёма" : "Высота ниши", "result-height", arOpening.height) : null

  const photo = session.photo
  const saveStatus = copy("", 15).named("result-save-status").style({ display: "none" })
  const attempts = new Map<string, { requestId: string; saved: boolean }>()
  const saveKey = () => JSON.stringify([opening?.depth, opening?.height])
  const wasSaved = () => attempts.get(saveKey())?.saved === true
  let saving = false
  const showSaveButton = (valid: boolean) => {
    saveButton.style({
      display: saving || (valid && wasSaved()) ? "none" : "flex",
      opacity: valid ? 1 : .55,
      pointerEvents: valid ? "all" : "none",
    })
  }
  const saveButton = primaryButton("Сохранить в историю", "result-save", async () => {
    if (saving || !updateOpening() || wasSaved()) return
    const key = saveKey()
    const attempt = attempts.get(key) ?? { requestId: newRequestId(), saved: false }
    attempts.set(key, attempt)
    saving = true
    for (const field of [depth, height]) {
      field?.input.blur()
      field?.input.style({ pointerEvents: "none" })
    }
    showSaveButton(true)
    saveStatus.text = "Сохраняем примерку…"
    saveStatus.style({ display: "flex" })
    try {
      const fitting = { requestId: attempt.requestId, product, opening, verdict: result }
      if (photo) await save(fitting, photo)
      else await save(fitting)
      attempt.saved = true
      saveStatus.text = "Примерка сохранена в истории"
    } catch {
      saveStatus.text = "Не удалось сохранить примерку. Проверьте соединение и попробуйте ещё раз."
    } finally {
      saving = false
      depth?.input.style({ pointerEvents: "all" })
      height?.input.style({ pointerEvents: "all" })
      showSaveButton(true)
    }
  })

  const headline = UIText("").named("result-title")
  const note = UIText("").style({ fontSize: 18, fontWeight: 600, color: colors.ink }).named("result-note")
  const details = copy("")
  const comparison = UIColumn().style({ gap: 8 })
  const invalid = copy("Проверьте размеры замера", 20, true).named("result-invalid").style({ display: "none" })
  const render = () => {
    const description = result && opening ? describeVerdict(result, opening, product) : null
    headline.text = description?.title ?? "Примерка готова"
    headline.style(description ? { fontSize: 34, fontWeight: 700, color: verdictColor(result.fits) }
      : { fontSize: 28, fontWeight: 700, color: colors.ink })
    note.text = description?.note ?? "Замера не было. Вернитесь и замерьте нишу или дверь, чтобы узнать точный запас."
    details.text = description?.details ?? ""
    details.style({ display: description?.details ? "flex" : "none" })
    if (opening && result) {
      const size = opening.kind === "door" && result.placement ? result.placement : sizeThrough(product, opening)
      comparison.setContent([
        plate(size, opening, result).named("result-diagram"),
        sizeComparison(product, opening, result),
      ])
    } else {
      comparison.setContent([copy(`Вещь: ${sizeText(product.size)}`)])
    }
  }
  const updateOpening = () => {
    if (!arOpening) return true
    const depthCm = depth?.read(true)
    const heightCm = height.read(true)
    const valid = depthCm !== null && heightCm !== null
    if (!valid) {
      invalid.style({ display: "flex" })
      for (const node of [headline, note, details, comparison, saveStatus]) node.style({ display: "none" })
      showSaveButton(false)
      return false
    }
    const changed = opening.depth !== depthCm || opening.height !== heightCm
    const wasInvalid = invalid.style.display === "flex"
    if (changed) {
      opening = { ...arOpening, depth: depthCm, height: heightCm }
      result = fitProduct(product, opening)
      session.opening = opening
      session.verdict = result
    }
    if (changed || wasInvalid) {
      invalid.style({ display: "none" })
      for (const node of [headline, note, comparison]) node.style({ display: "flex" })
      saveStatus.text = wasSaved() ? "Примерка сохранена в истории" : ""
      saveStatus.style({ display: wasSaved() ? "flex" : "none" })
      render()
    }
    showSaveButton(true)
    return true
  }
  depth?.input.onChange(updateOpening).style({ enterKey: "next" }).onSubmit(() => height.input.focus())
  height?.input.onChange(updateOpening).style({ enterKey: "done" }).onSubmit(() => height.input.blur())
  render()

  return UIScreen(
    UIScrollable(
      heading(product.title),
      headline, note, details, invalid,
      ...(opening && measureSource(opening) ? [copy(measureSource(opening), 14)] : []),
      ...(arOpening ? [UIColumn(
        copy("Дополните замер", 17, true),
        ...(depth ? [depth.row] : []),
        height.row,
      ).style(groupStyle())] : []),
      divider(),
      ...(photo ? [UIImage(photo).style({ width: "100%", height: 190, objectFit: "contain", borderRadius: 12 })] : []),
      comparison,
      saveButton,
      saveStatus,
      ...(editOpening && opening ? [ghostButton(opening.kind === "door" ? "Исправить замер двери" : "Исправить замер ниши", "result-edit-opening", editOpening)] : []),
      UIRow(ghostButton("Изменить вещь", "result-again", onAgain).style({flexGrow:1}),
        ghostButton("На главную", "result-home", onHome).style({flexGrow:1})).style({gap:8}),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style(pageStyle())
    .named("result")
}
