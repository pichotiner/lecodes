import { fitProduct } from "../logic/fit"
import { session } from "../shared/session"
import type { Opening } from "../shared/types"
import { colors, sizeText } from "../shared/ui"
import { buildBox } from "./box"
import { createMeasure } from "./measure"

type FitHandlers = {
  onDone: () => void
  onNoAr: () => void
}

const hudButton = (text: string, name: string, onClick: () => void, primary = false) =>
  UIButton(UIText(text).style({ color: primary ? colors.bg : colors.ink, fontSize: 14, fontWeight: 600 }))
    .style({ backgroundColor: primary ? colors.primary : colors.card, borderRadius: 24, minHeight: 48, paddingVertical: 10, paddingHorizontal: 12 })
    .named(name)
    .onClick(onClick)

const trackingHint = (state: string) =>
  state === "normal"
    ? "Двигайте коробку одним пальцем, поворачивайте двумя."
    : "Медленно поведите телефоном над полом."

export const openFit = async (handlers: FitHandlers) => {
  const product = session.product
  if (!product) return
  if (!ARScene.supported) {
    toast("На этом телефоне нет AR для примерки. Открываю схему: введите замер вручную.")
    handlers.onNoAr()
    return
  }

  const scene = new ARScene()
  const box = buildBox(product.size)
  scene.root.add(box)
  let controls = scene.addControls(box, { pinch: false })

  const title = UIText(`${product.title} · ${sizeText(product.size)}`).style({
    color: colors.ink,
    fontSize: 15,
    fontWeight: 600,
  })
  const hint = UIText(trackingHint("limited")).style({ color: colors.ink, fontSize: 14 }).named("fit-hint")
  const measured = UIText("").style({ color: colors.mid, fontSize: 16, fontWeight: 600 }).named("fit-measured")

  let measuringKind: Opening["kind"] = "niche"

  const measure = createMeasure(
    scene,
    count => {
      if (count === 1) hint.text = "Теперь нажмите на пол у второго края."
    },
    centimeters => {
      session.opening = { kind: measuringKind, width: centimeters, method: "ar" }
      const what = measuringKind === "door" ? "Проём" : "Ниша"
      measured.text = `${what}: ${centimeters} см`
      hint.text = "Замер готов. Нажмите «Готово» или замерьте заново."
      measure.stop()
      controls = scene.addControls(box, { pinch: false })
    },
  )

  const startMeasure = (kind: Opening["kind"]) => {
    measuringKind = kind
    session.opening = null
    controls.remove()
    measure.start()
    measured.text = ""
    hint.text = kind === "door" ? "Нажмите на пол у левого края дверного проёма." : "Нажмите на пол у левого края ниши."
  }

  const placeInFront = () => {
    scene.placeRoot()
    box.position = [0, 0, 0]
    box.eulerAngles = [0, 0, 0]
  }

  const turn = () => {
    box.eulerAngles = [0, (box.eulerAngles.y + 90) % 360, 0]
  }

  const finish = async () => {
    if (measure.active) {
      measure.stop()
      measure.clear()
    }
    try {
      session.photo = await scene.capture()
    } catch {
      session.photo = null
    }
    session.verdict = session.opening ? fitProduct(product, session.opening) : null
    handlers.onDone()
  }

  const top = UIWidget(title, hint, measured).style({
    top: 0,
    left: 0,
    right: 0,
    paddingTop: "safe-top",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 4,
    backgroundColor: colors.bg + "EE",
    pointerEvents: "none",
  })

  const bottom = UIWidget(
    UIRow(
      hudButton("Передо мной", "fit-place", placeInFront),
      hudButton("Повернуть 90°", "fit-turn", turn),
    ).style({ gap: 8, justifyContent: "center" }),
    UIRow(
      hudButton("Замер ниши", "fit-measure-niche", () => startMeasure("niche")),
      hudButton("Замер двери", "fit-measure-door", () => startMeasure("door")),
      hudButton("Готово", "fit-done", finish, true),
    ).style({ gap: 8, justifyContent: "center" }),
  ).style({ left: 0, right: 0, bottom: 0, paddingBottom: "safe-bottom", paddingHorizontal: 12, paddingTop: 12, gap: 8 })

  scene.widgets(top, bottom)
  scene.addEventListener("tracking", state => {
    if (!measure.active) hint.text = trackingHint(state)
  })
  scene.onBack(() => Router.pop())

  try {
    await Router.push(scene)
  } catch {
    toast("Не получилось включить камеру для примерки. Открываю схему.")
    handlers.onNoAr()
  }
}
