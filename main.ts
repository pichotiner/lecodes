import { openFit } from "./src/ar/fitScene"
import { planScreen } from "./src/plan/planScreen"
import { dimsScreen } from "./src/screens/dims"
import { homeScreen } from "./src/screens/home"
import { resultScreen } from "./src/screens/result"
import { session, startSession } from "./src/shared/session"
import type { Fitting, Product } from "./src/shared/types"
import { addScreen } from "./src/screens/add"
import { historyScreen, savedScreen, storeFitting } from "./src/screens/history"

const HOME_INDEX = 0
let dimsIndex = 1

const home = () => Router.pop(HOME_INDEX)
const showResult = () => {
  const entry: Fitting = { id: `fit-${Date.now()}`, createdAt: Date.now(), product: session.product!,
    opening: session.opening ?? undefined, verdict: session.verdict ?? undefined }
  const photo = session.photo
  Router.push(resultScreen(() => Router.pop(dimsIndex), home, () => {
    try {
      storeFitting(entry, photo)
      toast("Примерка сохранена в истории")
    } catch { toast("Не удалось сохранить примерку на устройстве.") }
  }))
}

const showPlan = (product: Product) => {
  startSession(product)
  Router.push(planScreen(showResult))
}

const showFit = (product: Product) => {
  startSession(product)
  openFit({ onDone: showResult, onNoAr: () => Router.push(planScreen(showResult)) })
}

const showDims = (draft: Product | null) => {
  dimsIndex = 1
  Router.push(dimsScreen(draft, showFit, showPlan))
}

const showAdd = () => Router.push(addScreen(source => {
  dimsIndex = 2
  Router.push(dimsScreen(source?.suggested ?? null, showFit, showPlan, source))
}))
const historyPage = () => historyScreen(entry => Router.push(savedScreen(entry, () => {
  dimsIndex = 3
  Router.push(dimsScreen(entry.product, showFit, showPlan))
}, () => Router.pop())), home)

Router.init(homeScreen(showDims, () => showDims(null), showAdd, () => Router.push(historyPage())))
