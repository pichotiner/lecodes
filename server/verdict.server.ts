import { fitProduct, verdict } from "../src/logic/fit"
import type { Dims, Opening, Product, Verdict } from "../src/shared/types"

export async function verdictOf(size: Dims, opening: Opening): Promise<Verdict> {
  return verdict(size, opening)
}

export async function verdictOfProduct(product: Pick<Product, "size" | "packed">, opening: Opening): Promise<Verdict> {
  return fitProduct(product, opening)
}
