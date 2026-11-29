import { sizeComparison } from "./sizeComparison"
import { save } from "../../server/fittings.server"
import { session } from "../shared/session"
import { divider } from "../shared/plate"
import { copy, heading } from "./collectionUi"
import { pageStyle, colors, measureSource, describeVerdict, ghostButton, primaryButton, sizeText, verdictColor } from "../shared/ui"

export const resultScreen = (onAgain: () => void, onHome: () => void, editOpening?: () => void) => {
  const product = session.product!
  const result = session.verdict
  const opening = session.opening

  const photo = session.photo
  const saveStatus = copy("", 15).named("result-save-status").style({ display: "none" })
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  let saving = false
  const saveButton = primaryButton("Сохранить в историю", "result-save", async () => {
    if (saving) return
    saving = true
    saveButton.style({ display: "none" })
    saveStatus.text = "Сохраняем примерку…"
    saveStatus.style({ display: "flex" })
    try {
      const fitting = { requestId, product, opening, verdict: result }
      if (photo) await save(fitting, photo)
      else await save(fitting)
      saveStatus.text = "Примерка сохранена в истории"
    } catch {
      saving = false
      saveStatus.text = "Не удалось сохранить примерку. Проверьте соединение и попробуйте ещё раз."
      saveButton.style({ display: "flex" })
    }
  })

  const description = result && opening ? describeVerdict(result, opening, product) : null
  const headline = description
    ? UIText(description.title).style({ fontSize: 20, fontWeight: 600, color: verdictColor(result.fits) })
    : UIText("Примерка готова").style({ fontSize: 28, fontWeight: 700, color: colors.ink })
  const note = description
    ? description.note
    : "Замера не было. Вернитесь и замерьте нишу или дверь, чтобы узнать точный запас."
  return UIScreen(
    UIScrollable(
      heading(product.title),
      headline.named("result-title"),
      UIText(note).style({ fontSize: 20, fontWeight: 600, color: colors.ink }).named("result-note"),
      ...(description?.details ? [copy(description.details)] : []),
      ...(opening && measureSource(opening) ? [copy(measureSource(opening), 14)] : []),
      divider(),
      ...(photo ? [UIImage(photo).style({ width: "100%", height: 190, objectFit: "contain", borderRadius: 12 })] : []),
      ...(opening && result ? [sizeComparison(product, opening, result)] : [copy(`Вещь: ${sizeText(product.size)}`)]),
      saveButton,
      saveStatus,
      ...(editOpening && opening ? [ghostButton(opening.kind === "door" ? "Исправить замер двери" : "Исправить замер ниши", "result-edit-opening", editOpening)] : []),
      UIRow(ghostButton("Размеры вещи", "result-again", onAgain).style({flexGrow:1}),
        ghostButton("На главную", "result-home", onHome).style({flexGrow:1})).style({gap:8}),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style(pageStyle())
    .named("result")
}
