import { presets } from "../shared/presets"
import type { Product } from "../shared/types"
import { pageStyle, colors, sizeText } from "../shared/ui"
import { study } from "../shared/plate"
import { action, copy, heading, sections } from "./collectionUi"

const silhouettes: Record<string,string> = {
  sofa: "M3 16v-5h3v3h12v-3h3v7H3zm3-4V8q0-2 2-2h8q2 0 2 2v4M6 18v2m12-2v2",
  wardrobe: "M4 3h16v17H4zM12 3v17m-2-11v4m4-4v4",
  fridge: "M6 2h12v19H6zm0 7h12M8 5v2m0 4v4",
  washer: "M4 3h16v18H4zM4 7h16m-13-2h3M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  armchair: "M6 12V7q0-3 3-3h6q3 0 3 3v5M3 11h4v3h10v-3h4v7H3zm3 7v2m12-2v2",
  tv: "M2 4h20v13H2zm10 13v3m-5 0h10",
}

const row = (p: Product, onPick: (p: Product) => void) =>
  UIButton(UIRow(
    UIImage(SvgSource(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="${silhouettes[p.category] ?? silhouettes.wardrobe}" fill="none" stroke="${colors.ink}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`))
      .style({ width: 24, height: 24 }),
    UIColumn(copy(p.title, 15, true), copy(sizeText(p.size), 14)).style({ flexGrow: 1, gap: 2 }),
    copy("›", 20),
  ).style({ width: "100%", alignItems: "center", gap: 12 }))
    .style({ minHeight: 50, paddingHorizontal: 0, backgroundColor: "#00000000", borderTopWidth: 1, borderColor: colors.line,
      borderRadius: 0, $pressed: { backgroundColor: colors.card } }).named(p.id).onClick(() => onPick(p))

export const homeScreen = (onPick: (p: Product) => void, onManual: () => void, onAdd: () => void, onHistory: () => void, onTheme: () => void) =>
  UIScreen(UIScrollable(
    UIRow(
      heading("Влезет?").style({ flexShrink: 1 }),
      UIButton(copy(colors.scheme === "light" ? "Тёмная тема" : "Светлая тема", 14, true))
        .named("home-theme").onClick(onTheme)
        .style({ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: colors.card,
          borderWidth: 1, borderColor: colors.line, $pressed: { opacity: .75 } }),
    ).style({ justifyContent: "space-between", alignItems: "center", gap: 8 }),
    sections(false,onHistory),
    copy("Поместится в нишу? Пройдёт в дверь?"),
    UIRow(
      UIImage(study({ width:120, depth:42, height:78 }, { kind:"niche", width:126 })).style({ width: "54%", aspectRatio: 1.68, objectFit: "cover", borderRadius: 8 }),
      UIColumn(copy("Пример замера", 13), copy("6 см", 31, true).style({ color: colors.accentText }), copy("запас по ширине", 14, true),
        copy("Вещь 120 · ниша 126", 12)).style({ gap: 2, flexShrink: 1 }),
    ).style({ alignItems: "center", gap: 14, backgroundColor: colors.card, borderRadius: 14, overflow: "hidden", borderWidth: 1, borderColor: colors.line }),
    UIColumn(action("Ввести размеры вещи", "home-manual", onManual, true), copy("Дальше выберете нишу или дверной проём.", 13))
      .style({ gap: 6 }),
    action("Найти размеры по ссылке или фото", "home-add", onAdd),
    UIColumn(copy("Готовые примеры", 19, true), copy("Ширина × глубина × высота, см", 14),
      ...presets.map(p => row(p,onPick))).style({ gap: 2, marginTop: 9 }),
  ).style({ flexGrow: 1, padding: 16, gap: 10 })).style(pageStyle()).named("home")
