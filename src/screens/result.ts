import { session } from "../shared/session"
import { colors, ghostButton, primaryButton, sizeText, verdictColor, verdictTitle } from "../shared/ui"

export const resultScreen = (onAgain: () => void, onHome: () => void) => {
  const product = session.product!
  const result = session.verdict
  const opening = session.opening

  const headline = result
    ? UIText(verdictTitle(result.fits)).style({ fontSize: 34, fontWeight: 700, color: verdictColor(result.fits) })
    : UIText("Примерка готова").style({ fontSize: 28, fontWeight: 700, color: colors.ink })
  const note = result
    ? result.note
    : "Замера не было. Вернитесь и замерьте нишу или дверь, чтобы узнать точный запас."
  const openingText = opening
    ? `${opening.kind === "door" ? "Проём" : "Ниша"}: ${opening.width} см`
    : ""

  return UIScreen(
    UIScrollable(
      headline.named("result-title"),
      UIText(note).style({ fontSize: 17, color: colors.ink }).named("result-note"),
      UIText(`${product.title} · ${sizeText(product.size)}`).style({ fontSize: 15, color: colors.muted }),
      openingText ? UIText(openingText).style({ fontSize: 15, color: colors.muted }) : null,
      session.photo ? UIImage(session.photo).style({ height: 320, borderRadius: 16 }) : null,
      UIText("Телефон мерит с погрешностью 1–3 см. Если запас маленький, перемерьте рулеткой.").style({
        fontSize: 13,
        color: colors.muted,
      }),
      primaryButton("Примерить ещё раз", "result-again", onAgain),
      ghostButton("На главную", "result-home", onHome),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style({ backgroundColor: colors.bg, paddingTop: "safe-top", paddingBottom: "safe-bottom" })
    .named("result")
}
