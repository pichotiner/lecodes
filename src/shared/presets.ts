import type { Product } from "./types"

export const presets: Product[] = [
  { id: "preset-sofa", title: "Диван трёхместный", category: "sofa", size: { width: 220, depth: 95, height: 85 }, source: "preset" },
  { id: "preset-wardrobe", title: "Шкаф-купе", category: "wardrobe", size: { width: 160, depth: 60, height: 220 }, source: "preset" },
  { id: "preset-fridge", title: "Холодильник", category: "fridge", size: { width: 60, depth: 66, height: 190 }, source: "preset" },
  { id: "preset-washer", title: "Стиральная машина", category: "washer", size: { width: 60, depth: 45, height: 85 }, source: "preset" },
  { id: "preset-armchair", title: "Кресло", category: "armchair", size: { width: 80, depth: 85, height: 100 }, source: "preset" },
  { id: "preset-tv", title: "Телевизор 65\"", category: "tv", size: { width: 145, depth: 8, height: 84 }, source: "preset" },
]
