import { sizeThrough } from "../logic/fit"
import { save } from "../../server/fittings.server"
import { session } from "../shared/session"
import { plate, divider } from "../shared/plate"
import { copy, heading } from "./collectionUi"
import { pageStyle, colors, describeVerdict, ghostButton, primaryButton, sizeText, verdictColor } from "../shared/ui"

export const resultScreen = (onAgain: () => void, onHome: () => void) => {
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

  const description = result && opening ? describeVerdict(result, opening) : null
  const headline = description
    ? UIText(description.title).style({ fontSize: 20, fontWeight: 600, color: verdictColor(result.fits) })
    : UIText("Примерка готова").style({ fontSize: 28, fontWeight: 700, color: colors.ink })
  const note = description
    ? description.note
    : "Замера не было. Вернитесь и замерьте нишу или дверь, чтобы узнать точный запас."
  const openingText = opening
    ? `${opening.kind === "door" ? "Проём" : "Ниша"}: ` + [
      `ширина ${opening.width} см`,
      opening.kind === "niche" && opening.depth !== undefined && `глубина ${opening.depth} см`,
      opening.height !== undefined && `высота ${opening.height} см`,
    ].filter(Boolean).join(", ")
    : ""

  return UIScreen(
    UIScrollable(
      heading(product.title),
      plate(opening ? sizeThrough(product, opening) : product.size, opening, result),
      UIRow(headline.named("result-title"),
        ...(result ? [copy(`${Math.abs(result.gapCm)} см`, 27, true).style({ color: verdictColor(result.fits) })] : [])
      ).style({ flexWrap: "wrap", gap: 8, justifyContent: "space-between", alignItems: "center" }),
      UIText(note).style({ fontSize: 17, color: colors.ink }).named("result-note"),
      divider(),
      UIText(`Вещь: ${sizeText(product.size)}`).style({ fontSize: 15, color: colors.muted }),
      ...(opening?.kind === "door" && product.packed ? [copy(`В упаковке: ${sizeText(product.packed)}`, 15)] : []),
      ...(openingText ? [UIText(openingText).style({ fontSize: 15, color: colors.muted })] : []),
      ...(photo ? [UIImage(photo).style({ height: 320, borderRadius: 16 })] : []),
      UIText("Телефон мерит с погрешностью 1–3 см. Если запас маленький, перемерьте рулеткой.").style({
        fontSize: 13,
        color: colors.muted,
      }),
      saveButton,
      saveStatus,
      UIRow(ghostButton("Ещё раз", "result-again", onAgain).style({flexGrow:1}),
        ghostButton("На главную", "result-home", onHome).style({flexGrow:1})).style({gap:8}),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style(pageStyle())
    .named("result")
}
