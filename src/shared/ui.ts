import type { Opening, Verdict } from "./types"

export const colors = {
  bg: "#000000",
  card: "#101214",
  ink: "#E7E9EA",
  muted: "#9A9FA4",
  accent: "#1D9BF0",
  good: "#52D8A0",
  mid: "#FFCA65",
  bad: "#FF869F",
  line: "#2F3336",
}

export const primaryButton = (text: string, name: string, onClick: () => void) =>
  UIButton(UIText(text).style({ color: colors.bg, fontSize: 16, fontWeight: 600 }))
    .style({ backgroundColor: colors.accent, borderRadius: 24, minHeight: 48, paddingHorizontal: 18, $pressed: { opacity: .82 } })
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
