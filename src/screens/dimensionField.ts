import { colors } from "../shared/ui"

export const inputField = (label: string, name: string, value: string, type: "text" | "number") => {
  const input = UIInput({
    type,
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.control,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 17,
    color: colors.ink,
  }).named(name)
  input.value = value
  const error = UIText("").style({ display: "none", fontSize: 14, color: colors.bad }).named(`${name}-error`)
  const setError = (message: string) => {
    error.text = message
    error.style({ display: message ? "flex" : "none" })
    input.style({ borderColor: message ? colors.bad : colors.control })
  }
  input.onChange(() => setError(""))
  const row = UIColumn(UIText(label).style({ fontSize: 13, color: colors.muted }), input, error).style({ gap: 4 })
  return { input, row, setError }
}

export const dimensionField = (label: string, name: string, value?: number) => {
  const { input, row, setError } = inputField(`${label}, см`, name, value === undefined ? "" : String(value), "number")
  const read = (optional = false): number | null | undefined => {
    const text = input.value.trim().replace(",", ".")
    if (!text && optional) {
      setError("")
      return undefined
    }
    const cm = Number(text)
    if (!/^\d*\.?\d+$/.test(text) || cm < 0.1 || cm > 1000) {
      setError(text ? `${label}: укажите число от 0,1 до 1000 см.` : `${label}: укажите размер в сантиметрах.`)
      return null
    }
    setError("")
    return Math.round(cm * 10) / 10
  }
  return { input, row, read, setError }
}
