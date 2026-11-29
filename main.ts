import { openFit } from "./src/ar/fitScene"
import { newPlanDraft, planScreen } from "./src/plan/planScreen"
import { dimsScreen } from "./src/screens/dims"
import { homeScreen } from "./src/screens/home"
import { resultScreen } from "./src/screens/result"
import { toggleTheme } from "./src/shared/ui"
import { session, startSession } from "./src/shared/session"
import type { Opening, Product, Verdict } from "./src/shared/types"
import { addScreen, type InputSource } from "./src/screens/add"
import { historyScreen, savedScreen } from "./src/screens/history"

const HOME_INDEX = 0
const home = () => Router.pop(HOME_INDEX)
const back = () => Router.pop()
const savedDimension = (value?: number) => value === undefined ? "" : String(value)

const showDims = (product: Product | null, dimsIndex = 1, source?: InputSource) => {
  const draft = newPlanDraft()
  const editProduct = () => Router.pop(dimsIndex)
  const completePlan = (opening: Opening, verdict: Verdict) => {
    session.opening = opening
    session.verdict = verdict
    if (opening.method !== "ar") session.photo = null
  }
  const manualPlan = (item: Product) => Router.push(planScreen(draft, item, (opening, verdict) => {
    completePlan(opening, verdict)
    Router.push(resultScreen(editProduct, home, back))
  }, back))
  const showPlan = (item: Product) => {
    startSession(item)
    manualPlan(item)
  }
  const editMeasuredOpening = () => {
    const { product: item, opening: measured } = session
    if (!item || !measured) return
    const editDraft = {
      ...draft,
      kind: measured.kind,
      [measured.kind]: {
        width: String(measured.width),
        depth: savedDimension(measured.depth),
        height: savedDimension(measured.height),
      },
    }
    Router.push(planScreen(editDraft, item, (opening, verdict) => {
      completePlan(opening, verdict)
      Object.assign(draft, editDraft)
      Router.pop(dimsIndex, { transition: "none" })
      Router.push(resultScreen(editProduct, home, editMeasuredOpening), { transition: "none" })
    }, back, measured))
  }
  const showFit = (item: Product) => openFit(item, {
    onDone: () => Router.replace(resultScreen(editProduct, home, editMeasuredOpening)),
    onNoAr: () => manualPlan(item),
  })
  Router.push(dimsScreen(product, showFit, showPlan, back, source))
}

const showAdd = () => Router.push(addScreen(source => showDims(null, 2, source), back))
const historyPage = () => historyScreen(entry => Router.push(savedScreen(entry,
  () => showDims(entry.product, 3), back)), home)

const buildHome = (): UIScreen => homeScreen(showDims, () => showDims(null), showAdd, () => Router.push(historyPage()), () => {
  toggleTheme()
  Router.replace(buildHome(), { transition: "none" })
})

Router.init(buildHome())
