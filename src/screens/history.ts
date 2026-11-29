import { sizeThrough } from "../logic/fit"
import { sizeComparison } from "./sizeComparison"
import { list, remove } from "../../server/fittings.server"
import type { Fitting } from "../shared/types"
import { colors, pageStyle, measureSource, describeVerdict, verdictColor, sizeText } from "../shared/ui"
import { action, copy, groupStyle, sections } from "./collectionUi"
import { study } from "../shared/plate"

const localEntries = (key: string): Fitting[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "[]")
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}
const serverCache = "vlezet.fittings.server.v1"
const legacyKey = "vlezet.fittings.v1"
let pendingDeletion: Promise<void> | undefined
const dateLabel = (n: number) => {
  const d = new Date(n)
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`
}
const description = (e: Fitting) => e.opening && e.verdict ? describeVerdict(e.verdict, e.opening, e.product) : null
export const historyScreen = (open: (e: Fitting) => void, home: () => void) => {
  const rows = UIColumn()
  const status = copy("").named("history-status")
  const feedback = copy("").named("history-feedback").style({ display: "none" })
  const deleteTitle = copy("", 19, true)
  let legacy = localEntries(legacyKey)
  let server: Fitting[] = []
  let request = 0
  let selected: { entry: Fitting; local: boolean } | undefined
  const writeCache = (entries: Fitting[]) => {
    try { localStorage.setItem(serverCache, JSON.stringify(entries)) } catch {}
  }
  const showFeedback = (message: string) => {
    feedback.text = message
    feedback.style({ display: message ? "flex" : "none" })
  }
  const deleteEntry = async () => {
    if (!selected || pendingDeletion) return
    const { entry, local } = selected
    ++request
    confirmDelete.hide()
    showFeedback("Удаляем примерку…")
    const removeEntry = async () => {
      if (local) {
        const entries = localEntries(legacyKey).filter(item => item.id !== entry.id)
        localStorage.setItem(legacyKey, JSON.stringify(entries))
        legacy = entries
      } else {
        await remove(entry.id)
        server = server.filter(item => item.id !== entry.id)
        writeCache(localEntries(serverCache).filter(item => item.id !== entry.id))
      }
    }
    pendingDeletion = removeEntry()
    try {
      await pendingDeletion
      if (Router.current === screen) {
        showFeedback("Примерка удалена")
        render()
        void load(false)
      }
    } catch {
      if (Router.current === screen) {
        showFeedback("Не удалось удалить примерку. Попробуйте ещё раз.")
        void load(false)
      }
    } finally {
      pendingDeletion = undefined
    }
  }
  const confirmDelete = UIModal(
    deleteTitle,
    action("Удалить", "history-delete-confirm", deleteEntry, true),
    action("Отмена", "history-delete-cancel", () => confirmDelete.hide()),
  ).style({ left: 16, right: 16, padding: 16, gap: 9, borderRadius: 16, backgroundColor: colors.bg })
    .onClose(() => { selected = undefined })

  const render = () => {
    const entries = [
      ...server.map(entry => ({ entry, local: false })),
      ...legacy.map(entry => ({ entry, local: true })),
    ].sort((a, b) => b.entry.createdAt - a.entry.createdAt)
    rows.setContent(entries.map(({ entry: e, local }, i) => {
      const summary = description(e)
      const kind = e.opening?.kind === "door" ? "Дверь" : "Ниша"
      const card = UIButton(UIRow(
        UIImage(study(e.opening ? sizeThrough(e.product, e.opening) : e.product.size, e.opening, e.verdict))
          .style({ width: 88, height: 64, objectFit: "cover", borderRadius: 6 }),
        UIColumn(
          copy(e.product.title, 17, true),
          copy(summary ? `${kind} · ${summary.title}` : e.opening ? kind : "Без замера", 15, true)
            .style({ color: e.verdict ? verdictColor(e.verdict.fits) : colors.muted }),
          ...(summary ? [copy(summary.note, 14)] : []),
          copy(dateLabel(e.createdAt), 13),
        ).style({ flexGrow: 1, flexBasis: 0, gap: 3 }),
        copy("›", 22),
      ).style({ width: "100%", alignItems: "center", gap: 12 }))
        .style(groupStyle()).named(`history-item-${i}`).onClick(() => open(e))
      const deleteButton = action("Удалить", `history-delete-${i}`, () => {
        if (pendingDeletion) return
        selected = { entry: e, local }
        deleteTitle.text = `Удалить примерку «${e.product.title}»?`
        confirmDelete.show()
      }).style({ alignSelf: "flex-end" })
      return UIColumn(card, deleteButton).style({ gap: 4 })
    }))
    return entries.length
  }
  const load = async (showLoading = true) => {
    const ticket = ++request
    retry.style({ display: "none" })
    if (showLoading) status.text = "Загружаем историю…"
    try {
      if (pendingDeletion) await pendingDeletion.catch(() => {})
      if (ticket !== request) return
      legacy = localEntries(legacyKey)
      const entries = await list()
      if (ticket !== request) return
      server = entries
      status.text = render() ? "Примерки этого устройства" : "Сохранённых примерок пока нет. После замера нажмите «Сохранить»."
      writeCache(entries)
    } catch {
      if (ticket !== request) return
      server = localEntries(serverCache)
      const count = render()
      status.text = count ? "Показаны записи с устройства. Не удалось обновить историю." : "Не удалось загрузить историю. Проверьте соединение."
      retry.style({ display: "flex" })
    }
  }
  const retry = action("Повторить загрузку", "history-retry", () => load()).style({ display: "none" })
  const screen = UIScreen(UIScrollable(
    copy("История примерок", 28, true), sections(true, home), status, retry, feedback, rows,
  ).style({ flexGrow: 1, padding: 16, gap: 14 })).style(pageStyle()).named("history")
    .widgets(confirmDelete).onOpen(() => {
      showFeedback("")
      void load()
    }).onClose(() => { ++request })
  return screen
}

export const savedScreen = (e: Fitting, again: () => void, history: () => void) => {
  const result = description(e)
  const o = e.opening
  return UIScreen(UIScrollable(
    copy(`Сохранено ${dateLabel(e.createdAt)}`, 14),
    copy(e.product.title, 28, true),
    UIColumn(copy(result?.title ?? (o ? "Замер сохранён" : "Без замера"), 21, true)
      .style({ color: e.verdict ? verdictColor(e.verdict.fits) : colors.muted }),
      ...(result ? [copy(result.note, 17, true)] : o ? [] : [copy("Сохранены только размеры вещи.")]),
      ...(result?.details ? [copy(result.details)] : []),
      ...(o && measureSource(o) ? [copy(measureSource(o), 14)] : [])).style(groupStyle()),
    ...(e.photoId ? [UIImage(e.photoId).named("saved-photo").style({ width: "100%", height: 190, borderRadius: 10, objectFit: "contain" })] : []),
    ...(o ? [sizeComparison(e.product, o, e.verdict)] : []),
    UIColumn(copy("Размеры вещи", 17, true), copy("Ширина × глубина × высота", 14), copy(sizeText(e.product.size), 19, true),
      ...(o?.kind === "door" && e.product.packed ? [copy(`В упаковке: ${sizeText(e.product.packed)}`, 15)] : []),
      ...(e.product.url ? [copy(e.product.url, 14)] : [])).style(groupStyle()),
    action("Примерить снова", "saved-again", again, true),
    action("К истории", "saved-history", history),
  ).style({ flexGrow: 1, padding: 16, gap: 12 })).style(pageStyle()).named("saved")
}
