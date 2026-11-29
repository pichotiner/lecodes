import type { Dims, Product } from "../shared/types"
import { colors, pageStyle, sizeText } from "../shared/ui"
import { action, backHeading, copy, groupStyle } from "./collectionUi"
import { dimensionField, inputField } from "./dimensionField"
import { divider } from "../shared/plate"
import type { InputSource } from "./add"

const readSize = (width: ReturnType<typeof dimensionField>, depth: typeof width, height: typeof width): Dims | null => {
  const w = width.read()
  const d = depth.read()
  const h = height.read()
  return w !== null && d !== null && h !== null ? { width: w, depth: d, height: h } : null
}

export const dimsScreen = (product: Product | null, onFit: (product: Product) => void, onPlan: (product: Product) => void, back: () => void, source?: InputSource) => {
  const draft = source?.suggested ?? product
  const sources = source?.suggested?.sources ?? []
  const title = inputField("Название", "dims-title", draft?.title ?? "", "text")
  const width = dimensionField("Ширина", "dims-width", draft?.size.width)
  const depth = dimensionField("Глубина", "dims-depth", draft?.size.depth)
  const height = dimensionField("Высота", "dims-height", draft?.size.height)

  title.input.style({ enterKey: "next" }).onSubmit(() => width.input.focus())
  width.input.style({ enterKey: "next" }).onSubmit(() => depth.input.focus())
  depth.input.style({ enterKey: "next" }).onSubmit(() => height.input.focus())
  height.input.style({ enterKey: "done" }).onSubmit(() => height.input.blur())

  let packed = draft?.packed
  let confirmedSize = draft?.size
  const packWidth = dimensionField("Ширина упаковки", "packed-width", packed?.width)
  const packDepth = dimensionField("Глубина упаковки", "packed-depth", packed?.depth)
  const packHeight = dimensionField("Высота упаковки", "packed-height", packed?.height)
  packWidth.input.style({ enterKey: "next" }).onSubmit(() => packDepth.input.focus())
  packDepth.input.style({ enterKey: "next" }).onSubmit(() => packHeight.input.focus())
  packHeight.input.style({ enterKey: "done" }).onSubmit(() => packHeight.input.blur())

  const packSummary = copy("", 15).named("dims-packed-size")
  const packAction = UIText("").style({ color: colors.ink, fontSize: 15, fontWeight: 600 })
  const setPacked = (size?: Dims) => {
    packed = size
    packSummary.text = size ? `В упаковке: ${sizeText(size)}` : "Размеры упаковки не указаны"
    packAction.text = size ? "Изменить" : "Добавить упаковку"
    removePack.style({ display: size ? "flex" : "none" })
  }
  const removePack = action("Убрать", "dims-packed-remove", () => setPacked())
  const packEditor = UIColumn(
    copy("Размеры упаковки", 19, true),
    packWidth.row, packDepth.row, packHeight.row,
    UIRow(
      action("Применить", "dims-packed-apply", () => {
        const size = readSize(packWidth, packDepth, packHeight)
        if (!size) return
        setPacked(size)
        closePackEditor()
      }, true),
      action("Отмена", "dims-packed-cancel", () => closePackEditor()),
    ).style({ gap: 8 }),
  ).style({ display: "none", gap: 9 })

  const editPack = UIButton(packAction).named("dims-packed-edit").style({
    minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 1, borderColor: colors.control,
  }).onClick(() => {
    for (const [field, value] of [[packWidth, packed?.width], [packDepth, packed?.depth], [packHeight, packed?.height]] as const) {
      field.input.value = value === undefined ? "" : String(value)
      field.setError("")
    }
    packButtons.style({ display: "none" })
    packEditor.style({ display: "flex" })
  })
  const packButtons = UIRow(editPack, removePack).style({ gap: 8 })
  const closePackEditor = () => {
    for (const field of [packWidth, packDepth, packHeight]) field.input.blur()
    packEditor.style({ display: "none" })
    packButtons.style({ display: "flex" })
  }
  setPacked(packed)

  let continueWith: ((keepPack: boolean) => void) | undefined
  const choosePack = (keepPack: boolean) => {
    const proceed = continueWith
    packConfirm.hide()
    proceed?.(keepPack)
  }
  const packConfirm = UIModal(
    copy("Оставить размеры упаковки?", 19, true),
    copy("Размеры вещи изменились. Для проверки двери используются размеры упаковки, если они указаны."),
    action("Оставить упаковку", "dims-packed-keep", () => choosePack(true), true),
    action("Продолжить без упаковки", "dims-packed-discard", () => choosePack(false)),
  ).style({ left: 16, right: 16, padding: 16, gap: 9, borderRadius: 16, backgroundColor: colors.bg })
    .onClose(() => { continueWith = undefined })

  const go = (next: (product: Product) => void) => () => {
    const size = readSize(width, depth, height)
    if (!size) return
    if (packEditor.style.display === "flex") {
      const edited = readSize(packWidth, packDepth, packHeight)
      if (!edited) return
      setPacked(edited)
      closePackEditor()
    }
    const item: Product = {
      id: product?.id ?? `manual-${Date.now()}`,
      title: title.input.value.trim() || "Моя вещь",
      category: draft?.category ?? "other",
      source: draft?.source ?? (source?.url ? "link" : source?.image ? "photo" : "manual"),
      url: draft?.url ?? source?.url,
      size,
    }
    const proceed = (keepPack: boolean) => {
      if (!keepPack) setPacked()
      confirmedSize = size
      next({ ...item, packed })
    }
    if (packed && confirmedSize && (size.width !== confirmedSize.width || size.depth !== confirmedSize.depth || size.height !== confirmedSize.height)) {
      for (const field of [title, width, depth, height]) field.input.blur()
      continueWith = proceed
      packConfirm.show()
    } else {
      proceed(true)
    }
  }

  return UIScreen(
    UIScrollable(
      backHeading("Размеры вещи", "dims-back", back),
      divider(),
      ...(source?.image ? [UIImage(source.image).style({ width: "100%", height: 150, objectFit: "contain" })] : []),
      ...(source?.url ? [UIText(draft?.url ?? source.url).style({ fontSize: 14, color: colors.muted })] : []),
      ...(source?.suggested ? [
        ...(source.suggested.foundWhere ? [copy(source.suggested.foundWhere, 14).named("dims-origin")] : []),
        UIText(`Уверенность ИИ: ${Math.round(source.suggested.confidence * 100)}%`).style({ fontSize: 14, color: colors.muted }).named("dims-confidence"),
        ...(sources.length ? [UIColumn(
          copy("Источники", 14, true),
          ...sources.map(({ title, url }, index) => action(title || url, `dims-source-${index}`, () => openURL(url))),
        ).style({ gap: 6 })] : []),
      ] : []),
      UIText("Укажите размеры в сантиметрах. Перед примеркой сверьте их с карточкой товара или рулеткой.").style({ fontSize: 15, color: colors.muted }),
      title.row,
      width.row,
      depth.row,
      height.row,
      UIColumn(
        packSummary,
        copy("Если понесёте вещь в упаковке, укажите её габариты для проверки двери.", 14),
        packButtons,
        packEditor,
      ).style(groupStyle()),
    ).style({ flexGrow: 1, flexBasis: 0, minHeight: 0, paddingHorizontal: 16, paddingVertical: 12, gap: 10 }),
    UIColumn(
      action("Проверить без камеры", "dims-plan", go(onPlan), true),
      action("Примерить с камерой (экспериментально)", "dims-fit", go(onFit)),
    ).style({ paddingHorizontal: 16, paddingVertical: 8, gap: 6, flexShrink: 0 }),
  )
    .style(pageStyle())
    .named("dims")
    .widgets(packConfirm)
}
