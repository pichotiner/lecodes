import { fitProduct } from "../logic/fit"
import type { Product, Opening, Verdict } from "./types"

const light = {
  scheme: "light" as const,
  bg: "#FFFFFF", card: "#F3F8F8", ink: "#0E1A1C", muted: "#4F6468", line: "#D3E1E2", control: "#7C9295",
  accent: "#0EA5A4", accentText: "#0B7C7B", primary: "#0B7C7B",
  good: "#147347", mid: "#855800", bad: "#AA2941",
  grid: "#A9C1C3", outline: "#566A6D", guide: "#7F9A9D", opening: "#DDEBEC",
  primaryGradient: "linear-gradient(120deg, #0B6E6D, #0E8FA6)",
  primaryGlow: "0 6px 18px rgba(14,165,164,.28)",
  pageGlow: "radial-gradient(circle at 85% -5%, rgba(34,211,238,.13), rgba(34,211,238,0) 55%)",
}

const dark = {
  scheme: "dark" as const,
  bg: "#15191A", card: "#1D2325", ink: "#E6EEEF", muted: "#97A8AA", line: "#30393B", control: "#687A7D",
  accent: "#2DD4BF", accentText: "#5EE2D0", primary: "#2DD4BF",
  good: "#52D8A0", mid: "#FFCA65", bad: "#FF869F",
  grid: "#353F41", outline: "#DCE3E3", guide: "#7B9194", opening: "#283133",
  primaryGradient: "linear-gradient(120deg, #2DD4BF, #38D0F0)",
  primaryGlow: "0 0 22px rgba(45,212,191,.36)",
  pageGlow: "radial-gradient(circle at 85% -5%, rgba(34,211,238,.15), rgba(34,211,238,0) 55%)",
}

const preference = signal<"light" | "dark">("light").stored("vlezet.appearance.v1")
export let colors = preference.value === "dark" ? dark : light

export const toggleTheme = () => {
  colors = colors.scheme === "light" ? dark : light
  preference.value = colors.scheme
}

export const pageStyle = () => ({
  backgroundColor: colors.bg, bgGradient: colors.pageGlow, colorScheme: colors.scheme,
  paddingTop: "safe-top" as const, paddingBottom: "safe-bottom" as const,
})

export const primaryButton = (text: string, name: string, onClick: () => void) =>
  UIButton(UIText(text).style({ color: colors.bg, fontSize: 16, fontWeight: 600 }))
    .style({ backgroundColor: colors.primary, bgGradient: colors.primaryGradient, boxShadow: colors.primaryGlow, borderRadius: 24, minHeight: 48, paddingHorizontal: 18, $pressed: { opacity: .82 } })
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
  const amount = Math.abs(v.gapCm) < 0.1 ? "менее 0,1" : gap
  const summary = v.gapCm < 0 ? `Не хватает ${amount} см` : v.gapCm === 0 ? "Без зазора" : `Минимальный запас ${amount} см`
  const note = axis ? `${summary} по ${axis}.` : `${summary}.`
  if (clearance) {
    const what = o.kind === "door" ? "Проём" : "Ниша"
    const item = o.kind === "door" && product.packed ? "упаковка" : "вещь"
    const dimension = v.tiltDeg === undefined ? item : product.packed ? "проекция упаковки" : "проекция вещи"
    const relation = Math.abs(clearance.available - clearance.needed - v.gapCm) < 1e-8 ? "=" : "≈"
    const needed = v.tiltDeg === undefined ? clearance.needed : Number(clearance.needed.toFixed(2))
    const difference = Math.abs(v.gapCm) > 0 && Math.abs(v.gapCm) < 0.1 ? "" : ` ${relation} ${cm(v.gapCm)} см`
    notes.push(`${what} ${cm(clearance.available)} − ${dimension} ${cm(needed)}${difference}.`)
  }
  if (v.tiltDeg !== undefined) {
    const angle = cm(Number(v.tiltDeg.toFixed(1)))
    notes.push(v.fits === "no" ? `Даже при наклоне примерно на ${angle}° в плоскости проёма.`
      : `При наклоне примерно на ${angle}° в плоскости проёма. Проверьте, есть ли место для манёвра.`)
  } else if (v.rotated) notes.push(o.kind === "door" ? "С учётом поворота вещи." : "При повороте на 90°.")
  if (missing) notes.push(`Проверьте также ${missing} ${o.kind === "door" ? "проёма" : "ниши"}.`)
  return { title, note, details: notes.join(" ") }
}

export const sizeText = (size: { width: number; depth: number; height: number }) =>
  `${size.width} × ${size.depth} × ${size.height} см`
