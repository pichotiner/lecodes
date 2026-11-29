import { colors, primaryButton, ghostButton } from "../shared/ui"
export const copy = (s: string, size = 15, strong = false) =>
  UIText(s).style({ fontSize: size, fontWeight: strong ? 600 : 400, color: strong ? colors.ink : colors.muted })
export const action = (s: string, name: string, go: () => void, primary = false) =>
  primary ? primaryButton(s,name,go) : ghostButton(s,name,go)
export const groupStyle = () => ({ backgroundColor: "#00000000", borderTopWidth: 1, borderColor: colors.line, paddingVertical: 14, gap: 9 })
export const heading = (s: string) => copy(s, 28, true).style({ letterSpacing: -.7 })
export const backHeading = (title: string, name: string, back: () => void) =>
  UIRow(heading(title).style({ flexShrink: 1 }), ghostButton("Назад", name, back))
    .style({ justifyContent: "space-between", alignItems: "center", gap: 8 })
export const sections = (history: boolean, switchPage: () => void) => {
  const tab = (label: string, active: boolean) => {
    const content = UIColumn(copy(label, 15, active),
      UIColumn().style({ width: 44, height: 3, borderRadius: 2, backgroundColor: active ? colors.accent : "#00000000" })
    ).style({ alignItems: "center", justifyContent: "flex-end", minHeight: 48, gap: 10 })
    return active ? content.style({ flexGrow: 1, flexBasis: 0 }) :
      UIButton(content).style({ flexGrow: 1, flexBasis: 0, minHeight: 48, padding: 0, borderRadius: 0, backgroundColor: "#00000000" })
        .named(history ? "history-home" : "home-history").onClick(switchPage)
  }
  return UIRow(tab("Примерка", !history), tab("История", history)).style({ borderBottomWidth: 1, borderColor: colors.line })
}
