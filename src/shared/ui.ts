import { fitProduct } from "../logic/fit"
import type { Product, Opening, Verdict } from "./types"

const light = {
  scheme: "light" as const,
  bg: "#FFFFFF", card: "#F7F9FA", ink: "#0F1419", muted: "#536471", line: "#CFD9DE", control: "#7F8F99",
  accent: "#1D9BF0", accentText: "#087ABC", primary: "#0F1419",
  good: "#147347", mid: "#855800", bad: "#AA2941",
  grid: "#AAB8C2", outline: "#596670", guide: "#8396A3", opening: "#DFE7EC",
}

const dark = {
  scheme: "dark" as const,
  bg: "#000000", card: "#101214", ink: "#E7E9EA", muted: "#9A9FA4", line: "#2F3336", control: "#66737D",
  accent: "#1D9BF0", accentText: "#1D9BF0", primary: "#1D9BF0",
  good: "#52D8A0", mid: "#FFCA65", bad: "#FF869F",
  grid: "#303337", outline: "#DCE0E3", guide: "#728895", opening: "#24272A",
}

const preference = signal<"light" | "dark">("light").stored("vlezet.appearance.v1")
export let colors = preference.value === "dark" ? dark : light

export const toggleTheme = () => {
  colors = colors.scheme === "light" ? dark : light
  preference.value = colors.scheme
}

export const pageStyle = () => ({
  backgroundColor: colors.bg, colorScheme: colors.scheme,
  paddingTop: "safe-top" as const, paddingBottom: "safe-bottom" as const,
})

export const primaryButton = (text: string, name: string, onClick: () => void) =>
  UIButton(UIText(text).style({ color: colors.bg, fontSize: 16, fontWeight: 600 }))
    .style({ backgroundColor: colors.primary, borderRadius: 24, minHeight: 48, paddingHorizontal: 18, $pressed: { opacity: .82 } })
    .named(name)
    .onClick(onClick)

export const ghostButton = (text: string, name: string, onClick: () => void) =>
  UIButton(UIText(text).style({ color: colors.ink, fontSize: 15, fontWeight: 600 }))
    .style({
      backgroundColor: colors.bg,
      borderWidth: 1,
      borderColor: colors.control,
      borderRadius: 24,
      paddingVertical: 12,
      paddingHorizontal: 16,
      minHeight: 48,
    })
    .named(name)
    .onClick(onClick)

export const verdictColor = (fits: "yes" | "tight" | "no") =>
  fits === "yes" ? colors.good : fits === "tight" ? colors.mid : colors.bad

export const verdictTitle = (fits: "yes" | "tight" | "no") =>
  fits === "yes" ? "Влезет" : fits === "tight" ? "Впритык" : "Не влезет"

const cm = (value: number) => String(value).replace(".", ",")

export const measureSource = (opening: Opening) => {
  if (opening.method === "manual") return "По введённым размерам"
  if (opening.method === "ar") return "Ширина измерена камерой. При малом запасе перепроверьте рулеткой."
  return ""
}

export const describeVerdict = (v: Verdict, o: Opening, product: Product) => {
  const needsDepth = o.kind === "niche" && o.depth === undefined
  const needsHeight = o.height === undefined
  const missing = [needsDepth && "глубину", needsHeight && "высоту"].filter(Boolean).join(" и ")
  const measured = ["ширине", o.kind === "niche" && !needsDepth && "глубине", !needsHeight && "высоте"].filter(Boolean).join(" и ")
  const status = v.fits === "yes" ? "проходит" : v.fits === "tight" ? "впритык" : "не проходит"
  const title = missing ? `По ${measured} ${status}` : verdictTitle(v.fits)
  const notes: string[] = []
  let clearance = v.clearance
  if (!clearance) {
    const previous = fitProduct(product, o)
    if (previous.gapCm === v.gapCm && previous.rotated === v.rotated && previous.fits === v.fits) clearance = previous.clearance
  }
  const gap = cm(Math.abs(v.gapCm))
  const axis = clearance && { width: "ширине", depth: "глубине", height: "высоте" }[clearance.axis]
  const summary = v.gapCm < 0 ? `Не хватает ${gap} см` : v.gapCm === 0 ? "Без зазора" : `Минимальный запас ${gap} см`
  const note = axis ? `${summary} по ${axis}.` : `${summary}.`
  if (clearance) {
    const what = o.kind === "door" ? "Проём" : "Ниша"
    const item = o.kind === "door" && product.packed ? "упаковка" : "вещь"
    const relation = Math.abs(clearance.available - clearance.needed - v.gapCm) < 1e-8 ? "=" : "≈"
    notes.push(`${what} ${cm(clearance.available)} − ${item} ${cm(clearance.needed)} ${relation} ${cm(v.gapCm)} см.`)
  }
  if (v.rotated) notes.push(o.kind === "door" ? "С учётом поворота вещи." : "При повороте на 90°.")
  if (missing) notes.push(`Проверьте также ${missing} ${o.kind === "door" ? "проёма" : "ниши"}.`)
  return { title, note, details: notes.join(" ") }
}

export const sizeText = (size: { width: number; depth: number; height: number }) =>
  `${size.width} × ${size.depth} × ${size.height} см`
