import type { Fitting } from "../shared/types"
import { describeVerdict, sizeText } from "../shared/ui"
import { action, copy, groupStyle, pageStyle, sections } from "./collectionUi"
import { plate, study } from "../shared/plate"

const key = "vlezet.fittings.v1"
const photos = new Map<string, File>()
const entries = (): Fitting[] => {
  const raw = localStorage.getItem(key)
  return raw ? JSON.parse(raw) : []
}
export const storeFitting = (entry: Fitting, photo: File | null) => {
  const list = [entry, ...entries().filter(it => it.id !== entry.id)]
  localStorage.setItem(key, JSON.stringify(list))
  if (photo) photos.set(entry.id, photo)
}
const dateLabel = (n: number) => {
  const d = new Date(n)
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}`
}
const description = (e: Fitting) => e.opening && e.verdict ? describeVerdict(e.verdict, e.opening) : null
export const historyScreen = (open: (e: Fitting) => void, home: () => void) => {
  const list = entries()
  return UIScreen(UIScrollable(
    copy("История примерок", 28, true),
    sections(true,home),
    copy(list.length ? "Сохранено на этом устройстве" : "Сохранённых примерок пока нет. После замера нажмите «Сохранить» на экране результата."),
    ...list.map((e, i) => UIButton(UIRow(
      UIImage(study(e.product.size,e.opening,e.verdict)).style({width:88,height:64,objectFit:"cover",borderRadius:6}),
      UIColumn(copy(e.product.title, 17, true),
      copy(description(e)?.title ?? "Без замера", 15), copy(dateLabel(e.createdAt), 13)).style({ flexShrink:1, gap: 3 })
    ).style({ width:"100%", alignItems:"center",gap:12 }))
      .style(groupStyle).named(`history-item-${i}`).onClick(() => open(e))),
  ).style({ flexGrow: 1, padding: 16, gap: 14 })).style(pageStyle).named("history")
}

export const savedScreen = (e: Fitting, again: () => void, history: () => void) => {
  const result = description(e)
  const photo = photos.get(e.id)
  const o = e.opening
  return UIScreen(UIScrollable(
    copy(`Сохранено ${dateLabel(e.createdAt)}`, 14),
    copy(e.product.title, 28, true),
    photo ? UIImage(photo).style({ width: "100%", height: 190, borderRadius: 10, objectFit: "contain" }) : plate(e.product.size,o,e.verdict),
    UIColumn(copy(result?.title ?? "Без замера", 21, true), copy(result?.note ?? "Сохранены только размеры вещи.")).style(groupStyle),
    UIColumn(copy("Размеры вещи", 17, true), copy("Ширина × глубина × высота", 14), copy(sizeText(e.product.size), 19, true),
      ...(e.product.url ? [copy(e.product.url, 14)] : [])).style(groupStyle),
    ...(o ? [UIColumn(copy(o.kind === "door" ? "Дверной проём" : "Ниша", 17, true), copy([
      `Ширина ${o.width} см`, o.depth !== undefined && `глубина ${o.depth} см`, o.height !== undefined && `высота ${o.height} см`,
    ].filter(Boolean).join(" · "))).style(groupStyle)] : []),
    action("Примерить снова", "saved-again", again, true),
    action("К истории", "saved-history", history),
  ).style({ flexGrow: 1, padding: 16, gap: 12 })).style(pageStyle).named("saved")
}
