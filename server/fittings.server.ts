import type { Fitting, Opening, Product, Verdict } from "../src/shared/types"
import { db } from "./db.server"

export type NewFitting = { requestId?: string; product: Product; opening?: Opening | null; verdict?: Verdict | null }

const HISTORY_LIMIT = 50
const MAX_CM = 1000

type FittingRow = {
  id: number
  product: Product
  opening: Opening | null
  verdict: Verdict | null
  photo: { url: string } | null
  createdAt: number
}

function callerDevice(): number {
  const device = request.session
  if (device === undefined || device === null) throw new ApiError(401, "Не получилось узнать устройство. Перезапустите приложение.")
  return device
}

function isSize(value: number) {
  return Number.isFinite(value) && value > 0 && value <= MAX_CM
}

function checkProduct(product: Product) {
  const { width, depth, height } = product.size
  if (!isSize(width) || !isSize(depth) || !isSize(height)) {
    throw new ApiError(400, "Размеры товара должны быть от 0 до 1000 см.")
  }
}

function toFitting(row: FittingRow): Fitting {
  return {
    id: String(row.id),
    product: row.product,
    opening: row.opening ?? undefined,
    verdict: row.verdict ?? undefined,
    photoId: row.photo?.url ?? undefined,
    createdAt: row.createdAt,
  }
}

export async function save(fitting: NewFitting, photo?: File): Promise<Fitting> {
  checkProduct(fitting.product)
  const device = callerDevice()
  const saveKey = fitting.requestId ? `${device}:${fitting.requestId}` : undefined
  try {
    const row = await db.fitting.insert({
      device,
      ...(saveKey ? { saveKey } : {}),
      product: fitting.product,
      opening: fitting.opening ?? null,
      verdict: fitting.verdict ?? null,
      photo: photo ?? null,
    }, { select: { id: true, product: true, opening: true, verdict: true, photo: true, createdAt: true } })
    return toFitting(row as FittingRow)
  } catch (error) {
    if (saveKey) {
      const saved = await db.fitting.where({ device, saveKey }).first()
      if (saved) return toFitting(saved as FittingRow)
    }
    throw error
  }
}

export async function list(): Promise<Fitting[]> {
  const rows = await db.fitting
    .where({ device: callerDevice() })
    .order("createdAt", "desc")
    .order("id", "desc")
    .limit(HISTORY_LIMIT)
  return (rows as FittingRow[]).map(toFitting)
}

export async function remove(id: string): Promise<void> {
  const rowId = Number(id)
  if (!Number.isInteger(rowId) || rowId <= 0) throw new ApiError(400, "Нет такой примерки.")
  await db.fitting.where({ id: rowId, device: callerDevice() }).deleteMany()
}
