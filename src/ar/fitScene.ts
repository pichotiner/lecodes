import { fitProduct } from "../logic/fit"
import { session } from "../shared/session"
import type { Opening } from "../shared/types"
import { colors, sizeText } from "../shared/ui"
import { buildBox } from "./box"
import { createMeasure } from "./measure"

type FitHandlers = {
  onDone: () => void | Promise<void>
  onNoAr: () => void
}

const SEARCH_FLOOR_HINT = "Медленно поведите телефоном над полом. Коробка появится, когда я найду пол."
const MOVE_BOX_HINT = "Двигайте коробку одним пальцем, поворачивайте двумя."

const trackingProblemHints: Record<ARTrackingReason, string> = {
  initializing: "Камера включается. Медленно поведите телефоном над полом.",
  excessiveMotion: "Слишком быстро. Ведите телефон медленнее.",
  insufficientFeatures: "Мало деталей на полу. Добавьте свет или наведите на пол с узором.",
  relocalizing: "Ищу комнату заново. Наведите телефон туда, где была коробка.",
}

let activeScene: ARScene | null = null

const hudButton = (text: string, name: string, onClick: () => void, primary = false) =>
  UIButton(UIText(text).style({ color: primary ? colors.bg : colors.ink, fontSize: 14, fontWeight: 600 }))
    .style({ backgroundColor: primary ? colors.primary : colors.card, borderRadius: 24, minHeight: 48, paddingVertical: 10, paddingHorizontal: 12 })
    .named(name)
    .onClick(onClick)

export const openFit = async (handlers: FitHandlers) => {
  const product = session.product
  if (!product) return
  if (activeScene) return
  if (!ARScene.supported) {
    toast("На этом телефоне нет AR для примерки. Открываю схему: введите замер вручную.")
    handlers.onNoAr()
    return
  }

  const scene = new ARScene()
  activeScene = scene
  let left = false
  let floorFound = false
  let measureReady = false

  const box = buildBox(product.size)
  box.visible = false
  scene.root.add(box)
  scene.showPlanes = true
  let controls = scene.addControls(box, { pinch: false })

  const title = UIText(`${product.title} · ${sizeText(product.size)}`).style({
    color: colors.ink,
    fontSize: 15,
    fontWeight: 600,
  })
  const hint = UIText(SEARCH_FLOOR_HINT).style({ color: colors.ink, fontSize: 14 }).named("fit-hint")
  const measured = UIText("").style({ color: colors.mid, fontSize: 16, fontWeight: 600 }).named("fit-measured")

  let measuringKind: Opening["kind"] = "niche"

  const showStatusHint = () => {
    if (measure.active || measureReady) return
    if (scene.trackingState === "limited" && scene.trackingReason) {
      hint.text = trackingProblemHints[scene.trackingReason]
      return
    }
    hint.text = floorFound ? MOVE_BOX_HINT : SEARCH_FLOOR_HINT
  }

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
      measureReady = true
      measure.stop()
      controls = scene.addControls(box, { pinch: false })
    },
  )

  const startMeasure = (kind: Opening["kind"]) => {
    measuringKind = kind
    measureReady = false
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

  const forget = () => {
    left = true
    if (activeScene === scene) activeScene = null
  }

  const leave = () => {
    if (left) return false
    forget()
    if (Router.current === scene) Router.pop()
    scene.close()
    return true
  }

  const fallBackToPlan = (message: string) => {
    if (!leave()) return
    toast(message)
    handlers.onNoAr()
  }

  const finish = async () => {
    if (left) return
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
    forget()
    await handlers.onDone()
    scene.close()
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

  scene.root.addEventListener("track", () => {
    floorFound = true
    box.visible = true
    scene.showPlanes = false
    showStatusHint()
  })
  scene.addEventListener("tracking", showStatusHint)
  scene.addEventListener("error", () => fallBackToPlan("Камера для примерки выключилась. Открываю схему: введите замер вручную."))
  scene.addEventListener("end", forget)
  scene.onBack(() => {
    leave()
  })

  const screenBeforeCamera = Router.current
  try {
    await Router.push(scene)
  } catch {
    if (left) return
    forget()
    scene.close()
    if (Router.current !== screenBeforeCamera) return
    toast("Не получилось включить камеру для примерки. Открываю схему.")
    handlers.onNoAr()
  }
}
