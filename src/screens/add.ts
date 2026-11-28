import { action, copy, groupStyle, pageStyle, palette, heading } from "./collectionUi"
import type { Product } from "../shared/types"

export type InputSource = { url?: string; image?: File; suggested?: Product }
export type Recognize = (source: InputSource) => Promise<Product | null>

export const addScreen = (next: (source?: InputSource) => void, recognize?: Recognize) => {
  let request = 0
  let pending = false
  let fallback: InputSource | undefined
  const status = copy("", 14).style({ display: "none" }).named("add-status")
  const proceed = async (source: InputSource) => {
    if (pending) return
    fallback = source
    if (!recognize) { next(source); return }
    pending = true
    const ticket = ++request
    const page = Router.current
    status.text = "Ищем размеры в карточке товара…"
    status.style({ display: "flex" })
    try {
      const result = await recognize(source)
      if (ticket !== request || Router.current !== page) return
      if (result && [result.size?.width, result.size?.depth, result.size?.height].every(n => Number.isFinite(n) && n > 0 && n <= 1000)) {
        status.style({ display: "none" })
        next({ ...source, suggested: result })
      } else { status.text = "Размеры не найдены. Выберите другое фото или введите их вручную." }
    } catch {
      if (ticket === request) status.text = "Не удалось прочитать карточку. Повторите попытку или введите размеры вручную."
    } finally { if (ticket === request) pending = false }
  }
  const link = UIInput({ type: "text", placeholder: "https://", padding: 12, borderRadius: 10,
    borderWidth: 1, borderColor: palette.edge, color: palette.ink, backgroundColor: palette.bg }).named("add-url")
  const hint = copy("Ссылка останется с товаром. Размеры укажете на следующем шаге.", 14)
  const useLink = () => {
    const url = link.value.trim()
    if (!/^https?:\/\/[^\s/]+\.[^\s/]+(?:[/?#]\S*)?$/i.test(url)) {
      hint.text = "Вставьте полную ссылку на товар, начиная с https://."
      hint.style({ color: "#FFC0B8" })
      return
    }
    proceed({ url })
  }
  const attach = async () => {
    try {
      const image = await openFilePicker({ accept: "image/*" })
      if (image) proceed({ image })
    } catch { toast("Не удалось открыть фото. Можно ввести размеры вручную.") }
  }
  return UIScreen(UIScrollable(
    heading("Что примеряем?"),
    UIColumn(copy("Ссылка на товар", 17, true), link, hint, action("Продолжить по ссылке", "add-link", useLink, true)).style(groupStyle),
    UIColumn(copy("Фото или скриншот", 17, true), copy("Откройте снимок карточки рядом с полями размеров.", 14),
      action("Выбрать изображение", "add-photo", attach)).style(groupStyle),
    status,
    action("Ввести размеры вручную", "add-manual", () => {
      ++request
      pending = false
      status.style({ display: "none" })
      next(fallback)
    }),
  ).style({ flexGrow: 1, padding: 16, gap: 14 })).style(pageStyle).named("add")
}
