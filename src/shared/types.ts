export type Dims = { width: number; depth: number; height: number }

export type Category = "sofa" | "wardrobe" | "fridge" | "washer" | "armchair" | "tv" | "other"

export type Product = {
  id: string
  title: string
  category: Category
  size: Dims
  packed?: Dims
  source: "preset" | "link" | "photo" | "manual"
  url?: string
}

export type ProductDraft = Omit<Product, "id"> & {
  confidence: number
  foundWhere: string
  sources?: { url: string; title: string }[]
}

export type Opening = { kind: "niche" | "door"; method?: "manual" | "ar"; width: number; height?: number; depth?: number }

export type Clearance = { axis: keyof Dims; available: number; needed: number }

export type Verdict = { fits: "yes" | "tight" | "no"; gapCm: number; rotated: boolean; note: string; clearance?: Clearance; placement?: Dims; tiltDeg?: number }

export type Fitting = {
  id: string
  product: Product
  opening?: Opening
  verdict?: Verdict
  photoId?: string
  createdAt: number
}
