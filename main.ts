import { openFit } from "./src/ar/fitScene"
import { planScreen } from "./src/plan/planScreen"
import { dimsScreen } from "./src/screens/dims"
import { homeScreen } from "./src/screens/home"
import { resultScreen } from "./src/screens/result"
import { startSession } from "./src/shared/session"
import type { Product } from "./src/shared/types"

const HOME_INDEX = 0
const DIMS_INDEX = 1

const showResult = () => Router.push(resultScreen(() => Router.pop(DIMS_INDEX), () => Router.pop(HOME_INDEX)))

const showPlan = (product: Product) => {
  startSession(product)
  Router.push(planScreen(showResult))
}

const showFit = (product: Product) => {
  startSession(product)
  openFit({ onDone: showResult, onNoAr: () => Router.push(planScreen(showResult)) })
}

const showDims = (draft: Product | null) => Router.push(dimsScreen(draft, showFit, showPlan))

Router.init(homeScreen(showDims, () => showDims(null)))
