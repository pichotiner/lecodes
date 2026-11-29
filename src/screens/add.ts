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
  let stageTimer: number | undefined
  let animation: ReturnType<UIColumn["animateTo"]> | undefined
  const status = copy("", 14).style({ display: "none" }).named("add-status")
  const progress = UIColumn().style({ height: 4, width: "40%", borderRadius: 2, backgroundColor: colors.accent })
  const progressTrack = UIColumn(progress).style({ display: "none", height: 4, borderRadius: 2, backgroundColor: colors.line }).named("add-progress")
  const setPending = (value: boolean) => {
    pending = value
    link.style({ pointerEvents: value ? "none" : "all" })
    linkButton.style({ opacity: value || !currentUrl() ? .55 : 1, pointerEvents: value ? "none" : "all" })
    photoButton.style({ opacity: value ? .55 : 1, pointerEvents: value ? "none" : "all" })
    progressTrack.style({ display: value ? "flex" : "none" })
    manualButton.style({ display: value ? "none" : "flex" })
    cancelButton.style({ display: value ? "flex" : "none" })
    if (value) {
      animation = progress.animateTo({ opacity: [1, .25, 1], duration: 900, loop: true })
    } else {
      if (stageTimer !== undefined) clearTimeout(stageTimer)
      stageTimer = undefined
      animation?.cancel()
      animation = undefined
    }
  }
  const stop = () => {
    ++request
    setPending(false)
    status.style({ display: "none" })
  }
  const proceed = async (source: InputSource) => {
    if (pending) return
    fallback = source
    const ticket = ++request
    const page = Router.current
    setPending(true)
    link.blur()
    status.text = source.image ? "Читаем изображение…" : "Проверяем ссылку…"
    status.style({ display: "flex" })
    stageTimer = setTimeout(() => {
      status.text = source.image ? "Ищем размеры на изображении…" : "Ищем размеры по ссылке или модели товара…"
    }, 2200)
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
      } else if (source.image && error instanceof RpcError && error.status === 413) {
        status.text = "Файл слишком большой. Выберите изображение до 10 МБ или введите размеры вручную."
      } else {
        status.text = error instanceof RpcError && [400, 402, 422, 429, 502, 503].includes(error.status)
          ? error.message
          : "Не удалось прочитать карточку. Повторите попытку или введите размеры вручную."
      }
    } finally { if (ticket === request) setPending(false) }
  }
  const link = UIInput({ type: "text", placeholder: "https://", padding: 12, borderRadius: 10,
    borderWidth: 1, borderColor: colors.control, color: colors.ink, backgroundColor: colors.bg }).named("add-url")
  const linkHelp = "Найдём размеры по ссылке. На следующем шаге их можно проверить и исправить."
  const hint = copy(linkHelp, 14)
  const currentUrl = () => link.value.match(/https?:\/\/[^\s<>"'«»]+/i)?.[0]
  link.onChange(() => {
    if (pending) return
    const url = currentUrl()
    if (url) {
      hint.text = linkHelp
      hint.style({ color: colors.muted })
    }
    if (fallback) {
      fallback = undefined
      stop()
    }
    linkButton.style({ opacity: url ? 1 : .55 })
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
  const photoButton = action("Выбрать изображение", "add-photo", attach)
  const enterManually = () => {
    stop()
    const url = currentUrl()
    next(fallback ?? (url ? { url } : undefined))
  }
  const manualButton = action("Ввести размеры вручную", "add-manual", enterManually)
  const cancelButton = action("Отмена — ввести вручную", "add-cancel", enterManually).style({ display: "none" })
  return UIScreen(UIScrollable(
    backHeading("Что примеряем?", "add-back", back),
    UIColumn(copy("Ссылка на товар", 17, true), link, hint, linkButton).style(groupStyle()),
    UIColumn(copy("Фото или скриншот", 17, true), copy("Выберите изображение, на котором видны характеристики товара.", 14), photoButton).style(groupStyle()),
    status, progressTrack, cancelButton, manualButton,
  ).style({ flexGrow: 1, padding: 16, gap: 14 })).style(pageStyle()).named("add").onClose(stop)
}
