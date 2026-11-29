import type { Opening, Verdict } from "./types"

const light = {
  scheme: "light" as const,
  bg: "#FFFFFF", card: "#F7F9FA", ink: "#0F1419", muted: "#536471", line: "#CFD9DE",
  accent: "#1D9BF0", accentText: "#087ABC", primary: "#0F1419",
  good: "#147347", mid: "#855800", bad: "#AA2941",
  grid: "#AAB8C2", outline: "#596670", guide: "#8396A3", opening: "#DFE7EC",
}

const dark = {
  scheme: "dark" as const,
  bg: "#000000", card: "#101214", ink: "#E7E9EA", muted: "#9A9FA4", line: "#2F3336",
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
      borderColor: colors.line,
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

export const describeVerdict = (v: Verdict, o: Opening) => {
  const needsDepth = o.kind === "niche" && o.depth === undefined
  const needsHeight = o.height === undefined
  if (!needsDepth && !needsHeight) return { title: verdictTitle(v.fits), note: v.note }
  const missing = [needsDepth && "глубину", needsHeight && "высоту"].filter(Boolean).join(" и ")
  const axes = ["ширине", o.kind === "niche" && !needsDepth && "глубине", !needsHeight && "высоте"].filter(Boolean).join(" и ")
  const status = v.fits === "yes" ? "проходит" : v.fits === "tight" ? "впритык" : "не проходит"
  const gap = v.fits === "no" ? `Не хватает ${Math.abs(v.gapCm)} см.` : `Запас ${v.gapCm} см.`
  const turn = !v.rotated ? "" : o.kind === "door" ? " Расчёт с поворотом вещи." : " Расчёт с поворотом на 90°."
  return { title: `По ${axes} ${status}`, note: `${gap}${turn} Проверьте также ${missing} ${o.kind === "door" ? "проёма" : "ниши"}.` }
}

export const sizeText = (size: { width: number; depth: number; height: number }) =>
  `${size.width} × ${size.depth} × ${size.height} см`
