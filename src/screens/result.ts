import { sizeComparison } from "./sizeComparison"
import { save } from "../../server/fittings.server"
import { session } from "../shared/session"
import type { Product } from "../shared/types"
import { divider, plate } from "../shared/plate"
import { fitProduct, sizeThrough } from "../logic/fit"
import { copy, groupStyle, heading } from "./collectionUi"
import { dimensionField } from "./dimensionField"
import { pageStyle, colors, measureSource, describeVerdict, ghostButton, primaryButton, sizeText, verdictColor } from "../shared/ui"

const newRequestId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`
const SAVED = "Примерка сохранена в истории"

type PendingSave = { response: ReturnType<typeof save>; withPhoto: boolean }
type SaveAttempt = { requestId: string; savedMessage?: string; pending?: PendingSave }
const attemptsByProduct = new WeakMap<Product, Map<string, SaveAttempt>>()

export const resultScreen = (onAgain: () => void, onHome: () => void, editOpening?: () => void) => {
  const product = session.product!
  let result = session.verdict
  let opening = session.opening
  const arOpening = opening?.method === "ar" ? opening : null
  const depth = arOpening?.kind === "niche" ? dimensionField("Глубина ниши", "result-depth", arOpening.depth) : null
  const height = arOpening ? dimensionField(arOpening.kind === "door" ? "Высота проёма" : "Высота ниши", "result-height", arOpening.height) : null

  const photo = opening?.method === "manual" ? null : session.photo
  const saveStatus = copy("", 15).named("result-save-status").style({ display: "none" })
  const attempts = attemptsByProduct.get(product) ?? new Map<string, SaveAttempt>()
  attemptsByProduct.set(product, attempts)
  const saveKey = () => JSON.stringify(opening ? [opening.kind, opening.method, opening.width, opening.depth, opening.height] : null)
  const wasSaved = () => attempts.get(saveKey())?.savedMessage !== undefined
  let saving = false
  let photoTooLarge = false
  const showStatus = (message: string) => {
    saveStatus.text = message
    saveStatus.style({ display: message ? "flex" : "none" })
  }
  const showSaveButtons = (valid: boolean) => {
    const canOfferSave = !saving && (!valid || !wasSaved())
    saveButton.style({
      display: canOfferSave ? "flex" : "none",
      opacity: valid ? 1 : .55,
      pointerEvents: valid ? "all" : "none",
    })
    photoOption.style({ display: canOfferSave && valid && photo && !photoTooLarge ? "flex" : "none" })
  }
  const followSave = async (attempt: SaveAttempt, pending: PendingSave) => {
    saving = true
    for (const field of [depth, height]) {
      field?.input.blur()
      field?.input.style({ pointerEvents: "none" })
    }
    showSaveButtons(true)
    showStatus("Сохраняем примерку…")
    try {
      const saved = await pending.response
      attempt.savedMessage = !!saved.photoId === pending.withPhoto ? SAVED
        : saved.photoId ? "Примерка уже сохранена со снимком. Её можно удалить в истории."
          : "Примерка уже сохранена в истории без снимка."
      showStatus(attempt.savedMessage)
    } catch (error) {
      if (pending.withPhoto && error instanceof RpcError && error.status === 413) {
        photoTooLarge = true
        showStatus("Снимок слишком большой. Можно сохранить примерку без снимка.")
      } else {
        showStatus("Не удалось сохранить примерку. Проверьте соединение и попробуйте ещё раз.")
      }
    } finally {
      if (attempt.pending === pending) attempt.pending = undefined
      saving = false
      depth?.input.style({ pointerEvents: "all" })
      height?.input.style({ pointerEvents: "all" })
      updateOpening()
    }
  }
  const syncSaveState = () => {
    const attempt = attempts.get(saveKey())
    if (attempt?.savedMessage) showStatus(attempt.savedMessage)
    if (attempt?.pending) void followSave(attempt, attempt.pending)
    else showSaveButtons(true)
  }
  const saveCurrent = (withPhoto: boolean) => {
    if (!updateOpening() || saving || wasSaved()) return
    const key = saveKey()
    const attempt = attempts.get(key) ?? { requestId: newRequestId() }
    const fitting = { requestId: attempt.requestId, product, opening, verdict: result }
    const response = withPhoto && photo ? save(fitting, photo) : save(fitting)
    const pending = { response, withPhoto }
    attempt.pending = pending
    attempts.set(key, attempt)
    return followSave(attempt, pending)
  }
  const saveButton = primaryButton("Сохранить в историю", "result-save", () => saveCurrent(false))
  const photoOption = UIColumn(
    copy("Любой, у кого есть ссылка на сохранённый снимок, сможет его открыть.", 14),
    ghostButton("Сохранить со снимком", "result-save-photo", () => saveCurrent(true)),
  ).style({ display: "none", gap: 6 })

  const headline = UIText("").named("result-title")
  const note = UIText("").style({ fontSize: 18, fontWeight: 600, color: colors.ink }).named("result-note")
  const details = copy("")
  const comparison = UIColumn().style({ gap: 8 })
  const invalid = copy("Проверьте размеры замера", 20, true).named("result-invalid").style({ display: "none" })
  const render = () => {
    const description = result && opening ? describeVerdict(result, opening, product) : null
    headline.text = description?.title ?? "Примерка готова"
    headline.style(description ? { fontSize: 34, fontWeight: 700, color: verdictColor(result.fits) }
      : { fontSize: 28, fontWeight: 700, color: colors.ink })
    note.text = description?.note ?? "Замера не было. Вернитесь и замерьте нишу или дверь, чтобы узнать точный запас."
    details.text = description?.details ?? ""
    details.style({ display: description?.details ? "flex" : "none" })
    if (opening && result) {
      const size = opening.kind === "door" && result.placement && result.tiltDeg === undefined
        ? result.placement : sizeThrough(product, opening)
      comparison.setContent([
        plate(size, opening, result).named("result-diagram"),
        sizeComparison(product, opening, result),
      ])
    } else {
      comparison.setContent([copy(`Вещь: ${sizeText(product.size)}`)])
    }
  }
  const updateOpening = () => {
    if (saving) return false
    if (!arOpening) {
      syncSaveState()
      return true
    }
    const depthCm = depth?.read(true)
    const heightCm = height.read(true)
    const valid = depthCm !== null && heightCm !== null
    if (!valid) {
      invalid.style({ display: "flex" })
      for (const node of [headline, note, details, comparison, saveStatus]) node.style({ display: "none" })
      showSaveButtons(false)
      return false
    }
    const changed = opening.depth !== depthCm || opening.height !== heightCm
    const wasInvalid = invalid.style.display === "flex"
    if (changed) {
      opening = { ...arOpening, depth: depthCm, height: heightCm }
      result = fitProduct(product, opening)
      session.opening = opening
      session.verdict = result
    }
    if (changed || wasInvalid) {
      invalid.style({ display: "none" })
      for (const node of [headline, note, comparison]) node.style({ display: "flex" })
      showStatus("")
      render()
    }
    syncSaveState()
    return true
  }
  const openEdit = () => {
    session.opening = opening
    session.verdict = result
    editOpening?.()
  }
  depth?.input.onChange(updateOpening).style({ enterKey: "next" }).onSubmit(() => height.input.focus())
  height?.input.onChange(updateOpening).style({ enterKey: "done" }).onSubmit(() => height.input.blur())
  render()

  return UIScreen(
    UIScrollable(
      heading(product.title),
      headline, note, details, invalid,
      ...(opening && measureSource(opening) ? [copy(measureSource(opening), 14)] : []),
      ...(arOpening ? [UIColumn(
        copy("Дополните замер", 17, true),
        ...(depth ? [depth.row] : []),
        height.row,
      ).style(groupStyle())] : []),
      divider(),
      ...(photo ? [UIImage(photo).named("result-photo").style({ width: "100%", height: 190, objectFit: "contain", borderRadius: 12 })] : []),
      comparison,
      saveButton,
      photoOption,
      saveStatus,
      ...(editOpening && opening ? [ghostButton(opening.kind === "door" ? "Исправить замер двери" : "Исправить замер ниши", "result-edit-opening", openEdit)] : []),
      UIRow(ghostButton("Изменить вещь", "result-again", onAgain).style({flexGrow:1}),
        ghostButton("На главную", "result-home", onHome).style({flexGrow:1})).style({gap:8}),
    ).style({ flexGrow: 1, padding: 20, gap: 12 }),
  )
    .style(pageStyle())
    .named("result")
    .onOpen(updateOpening)
}
