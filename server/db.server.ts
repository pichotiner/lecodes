import type { Opening, Product, ProductDraft, Verdict } from "../src/shared/types"

const CachedProduct = model({
  url: t.string().unique(),
  draft: t.json<ProductDraft>(),
  rulesVersion: t.int().optional(),
  createdAt: t.date().default("now"),
})

const Fitting = model({
  device: t.int().index(),
  saveKey: t.string().optional().unique(),
  product: t.json<Product>(),
  opening: t.json<Opening>().optional(),
  verdict: t.json<Verdict>().optional(),
  photo: t.image({ max: 1600 }).optional(),
  createdAt: t.date().default("now"),
})

export const db = defineDb({ CachedProduct, Fitting })
