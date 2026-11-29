import { colors, pageStyle } from "../shared/ui"
import { action, copy, groupStyle, backHeading } from "./collectionUi"
import { fromLink, fromPhoto } from "../../server/dims.server"
import type { ProductDraft } from "../shared/types"

type Source = { url: string; image?: never } | { image: File; url?: never }
export type InputSource = Source & { suggested?: ProductDraft }

export const addScreen = (next: (source?: InputSource) => void, back: () => void) => {
  let request = 0
  let pending = false
  let fallback: InputSource | undefined
  const status = copy("", 14).style({ display: "none" }).named("add-status")
  const proceed = async (source: InputSource) => {
    if (pending) return
    fallback = source
    pending = true
    const ticket = ++request
    const page = Router.current
    status.text = "Ищем размеры в карточке товара…"
    status.style({ display: "flex" })
    try {
      const result = source.image ? await fromPhoto(source.image) : await fromLink(source.url)
      if (ticket !== request || Router.current !== page) return
      if (result && [result.size?.width, result.size?.depth, result.size?.height].every(n => Number.isFinite(n) && n > 0 && n <= 1000)) {
        status.style({ display: "none" })
        next({ ...source, suggested: result })
      } else { status.text = "Размеры не найдены. Выберите другое фото или введите их вручную." }
    } catch (error) {
      if (ticket !== request || Router.current !== page) return
      if (error instanceof RpcError && error.status === 0) {
        status.text = "Нет связи с сервером. Попробуйте ещё раз или введите размеры вручную."
      } else {
        status.text = error instanceof RpcError && [400, 402, 422, 429, 502, 503].includes(error.status)
          ? error.message
          : "Не удалось прочитать карточку. Повторите попытку или введите размеры вручную."
      }
    } finally { if (ticket === request) pending = false }
  }
  const link = UIInput({ type: "text", placeholder: "https://", padding: 12, borderRadius: 10,
    borderWidth: 1, borderColor: colors.control, color: colors.ink, backgroundColor: colors.bg }).named("add-url")
  const linkHelp = "Найдём размеры по ссылке. На следующем шаге их можно проверить и исправить."
  const hint = copy(linkHelp, 14)
  const currentUrl = () => link.value.match(/https?:\/\/[^\s<>"'«»]+/i)?.[0]
  link.onChange(() => {
    const url = currentUrl()
    linkButton.style({ opacity: url ? 1 : .55 })
    if (url) {
      hint.text = linkHelp
      hint.style({ color: colors.muted })
    }
    if (fallback) {
      ++request
      pending = false
      fallback = undefined
      status.style({ display: "none" })
    }
  })
  const useLink = () => {
    const url = currentUrl()
    if (!url) {
      hint.text = "Вставьте полную ссылку на товар, начиная с https://."
      hint.style({ color: colors.bad })
      return
    }
    hint.style({ color: colors.muted })
    hint.text = linkHelp
    return proceed({ url })
  }
  const attach = async () => {
    if (pending) return
    const ticket = request
    try {
      const image = await openFilePicker({ accept: "image/*" })
      if (image && ticket === request) await proceed({ image })
    } catch { toast("Не удалось открыть фото. Можно ввести размеры вручную.") }
  }
  const linkButton = action("Найти размеры по ссылке", "add-link", useLink, true).style({ opacity: .55 })
  return UIScreen(UIScrollable(
    backHeading("Что примеряем?", "add-back", back),
    UIColumn(copy("Ссылка на товар", 17, true), link, hint, linkButton).style(groupStyle()),
    UIColumn(copy("Фото или скриншот", 17, true), copy("Выберите изображение, на котором видны характеристики товара.", 14),
      action("Выбрать изображение", "add-photo", attach)).style(groupStyle()),
    status,
    action("Ввести размеры вручную", "add-manual", () => {
      ++request
      pending = false
      status.style({ display: "none" })
      const url = currentUrl()
      next(fallback ?? (url ? { url } : undefined))
    }),
  ).style({ flexGrow: 1, padding: 16, gap: 14 })).style(pageStyle()).named("add").onClose(() => {
    ++request
    pending = false
    status.style({ display: "none" })
  })
}
