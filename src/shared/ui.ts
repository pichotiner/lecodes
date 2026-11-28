export const colors = {
  bg: "#f5f6fa",
  card: "#ffffff",
  ink: "#1c2230",
  muted: "#5d6677",
  accent: "#2b59d9",
  good: "#1f7a4d",
  mid: "#8a6100",
  bad: "#b23a3a",
  line: "#e3e6ee",
}

export const primaryButton = (text: string, name: string, onClick: () => void) =>
  UIButton(UIText(text).style({ color: "#ffffff", fontSize: 17, fontWeight: 600 }))
    .style({ backgroundColor: colors.accent, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20 })
    .named(name)
    .onClick(onClick)

export const ghostButton = (text: string, name: string, onClick: () => void) =>
  UIButton(UIText(text).style({ color: colors.accent, fontSize: 16, fontWeight: 600 }))
    .style({
      backgroundColor: colors.card,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: colors.line,
    })
    .named(name)
    .onClick(onClick)

export const verdictColor = (fits: "yes" | "tight" | "no") =>
  fits === "yes" ? colors.good : fits === "tight" ? colors.mid : colors.bad

export const verdictTitle = (fits: "yes" | "tight" | "no") =>
  fits === "yes" ? "Влезет" : fits === "tight" ? "Впритык" : "Не влезет"

export const sizeText = (size: { width: number; depth: number; height: number }) =>
  `${size.width} × ${size.depth} × ${size.height} см`
