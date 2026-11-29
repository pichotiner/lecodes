import { openFit } from "./src/ar/fitScene"
import { newPlanDraft, planScreen } from "./src/plan/planScreen"
import { dimsScreen } from "./src/screens/dims"
import { homeScreen } from "./src/screens/home"
import { resultScreen } from "./src/screens/result"
import { toggleTheme } from "./src/shared/ui"
import { session, startSession } from "./src/shared/session"
import type { Product } from "./src/shared/types"
import { addScreen, type InputSource } from "./src/screens/add"
import { historyScreen, savedScreen } from "./src/screens/history"

const HOME_INDEX = 0
const home = () => Router.pop(HOME_INDEX)
const back = () => Router.pop()

const showDims = (product: Product | null, dimsIndex = 1, source?: InputSource) => {
  const draft = newPlanDraft()
  const editProduct = () => Router.pop(dimsIndex)
  const manualPlan = () => Router.push(planScreen(draft, () =>
    Router.push(resultScreen(editProduct, home, back)), back))
  const showPlan = (item: Product) => {
    startSession(item)
    manualPlan()
  }
  const editMeasuredOpening = () => {
    if (session.opening) {
      draft.kind = session.opening.kind
      draft[session.opening.kind].width = String(session.opening.width)
    }
    manualPlan()
  }
  const showFit = (item: Product) => {
    startSession(item)
    openFit({ onDone: () => Router.replace(resultScreen(editProduct, home, editMeasuredOpening)), onNoAr: manualPlan })
  }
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
