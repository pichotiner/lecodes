import { fitProduct } from "../logic/fit"
import { session, startSession } from "../shared/session"
import type { Opening, Product } from "../shared/types"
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

export const openFit = async (product: Product, handlers: FitHandlers) => {
  if (activeScene) return
  startSession(product)
  if (!ARScene.supported) {
    toast("На этом телефоне нет AR для примерки. Открываю схему: введите замер вручную.")
    handlers.onNoAr()
    return
  }
  if (device.platform === "web") {
    toast("В браузере камера не измеряет проёмы. Открываю схему: введите замер вручную.")
    handlers.onNoAr()
    return
  }

  const screenBeforeCamera = Presentable.current
  const scene = new ARScene()
  activeScene = scene
  let left = false
  let finishing = false
  let floorFound = false
  let opening: Opening | null = null

  const box = new Node()
  const productBox = buildBox(product.size)
  let packedBox: Node | undefined
  box.add(productBox)
  box.visible = false
  scene.root.add(box)
  scene.showPlanes = true
  let controls: ReturnType<ARScene["addControls"]> | undefined = scene.addControls(box, { pinch: false })
  const detachControls = () => {
    controls?.remove()
    controls = undefined
  }

  const productTitle = `${product.title} · ${sizeText(product.size)}`
  const title = UIText(productTitle).style({
    color: colors.ink,
    fontSize: 15,
    fontWeight: 600,
  })
  const hint = UIText(SEARCH_FLOOR_HINT).style({ color: colors.ink, fontSize: 14 }).named("fit-hint")
  const measured = UIText("").style({ color: colors.mid, fontSize: 16, fontWeight: 600 }).named("fit-measured")

  let measuringKind: Opening["kind"] = "niche"

  const showStatusHint = () => {
    if (left || finishing || measure.active || opening) return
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
      opening = { kind: measuringKind, width: centimeters, method: "ar" }
      const what = measuringKind === "door" ? "Проём" : "Ниша"
      measured.text = `${what}: ${centimeters} см`
      hint.text = "Замер готов. Нажмите «Готово» или замерьте заново."
      controls = scene.addControls(box, { pinch: false })
    },
  )

  const startMeasure = (kind: Opening["kind"]) => {
    if (left || finishing) return
    measuringKind = kind
    opening = null
    const packed = kind === "door" ? product.packed : undefined
    if (packed && !packedBox) {
      packedBox = buildBox(packed)
      box.add(packedBox)
    }
    productBox.visible = !packed
    if (packedBox) packedBox.visible = !!packed
    title.text = packed ? `${product.title} · в упаковке ${sizeText(packed)}` : productTitle
    detachControls()
    measure.start()
    measured.text = ""
    hint.text = kind === "door" ? "Нажмите на пол у левого края дверного проёма." : "Нажмите на пол у левого края ниши."
  }

  const placeInFront = () => {
    if (left || finishing) return
    scene.placeRoot()
    box.position = [0, 0, 0]
    box.eulerAngles = [0, 0, 0]
  }

  const turn = () => {
    if (left || finishing) return
    box.eulerAngles = [0, (box.eulerAngles.y + 90) % 360, 0]
  }

  const forget = () => {
    if (left) return false
    left = true
    measure.stop()
    detachControls()
    if (activeScene === scene) activeScene = null
    return true
  }

  const leave = () => {
    if (!forget()) return false
    if (Presentable.current === scene) Router.pop()
    scene.close()
    return true
  }

  const fallBackToPlan = (message: string) => {
    const current = Presentable.current
    const stillOnFitPath = current === scene || current === screenBeforeCamera
    if (!leave()) return
    if (!stillOnFitPath) return
    toast(message)
    handlers.onNoAr()
  }

  const finish = async () => {
    if (left || finishing || Presentable.current !== scene) return
    finishing = true
    if (measure.active) {
      measure.stop()
      measure.clear()
    }
    detachControls()
    hint.text = "Завершаю примерку…"
    const photo = await scene.capture().catch(() => null)
    if (left || Presentable.current !== scene) return
    session.opening = opening
    session.photo = photo
    session.verdict = opening ? fitProduct(product, opening) : null
    forget()
    try {
      await handlers.onDone()
    } finally {
      if (Presentable.current === scene) Router.pop()
      scene.close()
    }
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
  scene.onBack(leave)
  scene.onClose(() => {
    if (forget()) scene.close()
  })

  try {
    await Router.push(scene)
  } catch {
    fallBackToPlan("Не получилось включить камеру для примерки. Открываю схему.")
  }
}
