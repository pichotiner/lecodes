import { presets } from "../shared/presets"
import type { Product } from "../shared/types"
import { colors, primaryButton, sizeText } from "../shared/ui"

const presetCard = (product: Product, onPick: (product: Product) => void) =>
  UIButton(
    UIColumn(
      UIText(product.title).style({ fontSize: 17, fontWeight: 600, color: colors.ink }),
      UIText(sizeText(product.size)).style({ fontSize: 14, color: colors.muted }),
    ).style({ gap: 2, alignItems: "flex-start", flexGrow: 1 }),
  )
    .style({
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.line,
      justifyContent: "flex-start",
    })
    .named(product.id)
    .onClick(() => onPick(product))

export const homeScreen = (onPick: (product: Product) => void, onManual: () => void) =>
  UIScreen(
    UIScrollable(
      UIText("Влезет?").style({ fontSize: 32, fontWeight: 700, color: colors.ink }),
      UIText("Примерьте покупку у себя дома до заказа.").style({ fontSize: 16, color: colors.muted }),
      primaryButton("Примерить свою вещь", "home-manual", onManual),
      UIText("Или начните с примера").style({ fontSize: 15, fontWeight: 600, color: colors.muted, marginTop: 8 }),
      ...presets.map(product => presetCard(product, onPick)),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style({ backgroundColor: colors.bg, paddingTop: "safe-top", paddingBottom: "safe-bottom" })
    .named("home")
