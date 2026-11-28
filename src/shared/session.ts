import type { Opening, Product, Verdict } from "./types"

export type Session = {
  product: Product | null
  opening: Opening | null
  verdict: Verdict | null
  photo: File | null
}

export const session: Session = { product: null, opening: null, verdict: null, photo: null }

export const startSession = (product: Product) => {
  session.product = product
  session.opening = null
  session.verdict = null
  session.photo = null
}
