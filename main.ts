import { openFit } from "./src/ar/fitScene"
import { planScreen } from "./src/plan/planScreen"
import { dimsScreen } from "./src/screens/dims"
import { homeScreen } from "./src/screens/home"
import { resultScreen } from "./src/screens/result"
import { toggleTheme } from "./src/shared/ui"
import { startSession } from "./src/shared/session"
import type { Product } from "./src/shared/types"
import { addScreen } from "./src/screens/add"
import { historyScreen, savedScreen } from "./src/screens/history"

const HOME_INDEX = 0
let dimsIndex = 1

const home = () => Router.pop(HOME_INDEX)
const showResult = () => Router.push(resultScreen(() => Router.pop(dimsIndex), home))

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
  Router.push(dimsScreen(null, showFit, showPlan, source))
}))
const historyPage = () => historyScreen(entry => Router.push(savedScreen(entry, () => {
  dimsIndex = 3
  Router.push(dimsScreen(entry.product, showFit, showPlan))
}, () => Router.pop())), home)

const buildHome = (): UIScreen => homeScreen(showDims, () => showDims(null), showAdd, () => Router.push(historyPage()), () => {
  toggleTheme()
  Router.replace(buildHome(), { transition: "none" })
})

Router.init(buildHome())
