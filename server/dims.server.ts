import type { Category, Dims, ProductDraft } from "../src/shared/types"
import { db } from "./db.server"

type Extracted = {
  found: boolean
  title: string
  category: Category
  widthCm: number | null
  depthCm: number | null
  heightCm: number | null
  packedWidthCm: number | null
  packedDepthCm: number | null
  packedHeightCm: number | null
  confidence: number
  foundWhere: string
  fromTitleOnly: boolean
}

const MAX_CM = 1000
const MIN_CM = 0.1
const MAX_URL_LENGTH = 2000
const RULES_VERSION = 2
const TRACKING_PARAMS = /^(utm_.*|gclid|yclid|fbclid|ysclid|_openstat|from|asb|asb2|at|sh)$/i

type WebUrl = { hash: string; searchParams: { keys(): Iterable<string>; delete(key: string): void }; toString(): string }
const WebUrl = (globalThis as unknown as { URL: new (href: string) => WebUrl }).URL

const MANUAL = "Введите размеры вручную или выберите пример."

const RULES = [
  "Размеры товара — в сантиметрах. Миллиметры раздели на 10, метры умножь на 100.",
  "widthCm — ширина, слева направо, если смотреть на товар спереди. У дивана это длина. depthCm — глубина, спереди назад. heightCm — высота от пола до верха.",
  "Если на странице «Ш×Г×В», «Д×Ш×В» или похожее, разложи стороны по смыслу, а не по порядку.",
  "Бери габариты товара в собранном виде. Не подставляй размеры спального места, ниши для установки, диагональ или размеры упаковки вместо размеров товара.",
  "Телевизор: размеры без подставки. Холодильник и стиральная машина: размеры корпуса без ручек, если есть оба варианта.",
  "packed*Cm — три габарита одной упаковки, только если все явно указаны для одного места. Если товар в нескольких коробках или одного размера нет, все packed*Cm = null.",
  "Не придумывай: размер, которого нет, — null, и тогда found = false.",
  "category — sofa, wardrobe, fridge, washer, armchair, tv или other.",
  "confidence от 0 до 1: насколько ты уверен в трёх основных размерах.",
  "foundWhere — коротко, где и в каком виде нашёл размеры, например «характеристики: 220×95×85 см».",
  "title — короткое название товара по-русски, без артикула и цены.",
  "fromTitleOnly = true, если размеры взяты только из названия товара, адреса ссылки или заголовка страницы, а блока характеристик с габаритами не было. Иначе false.",
].join("\n")

const READ_SYSTEM = [
  "Ты находишь габариты товара по ссылке из интернет-магазина: название, тип, ширину, глубину, высоту, размеры в упаковке, единицы измерения.",
  "Сначала открой ссылку инструментом page.",
  "Если страница не открылась или размеров на ней нет, найди габариты именно этой модели инструментом search: по названию и артикулу модели из адреса ссылки или заголовка страницы. Лучше всего сайт производителя или другой магазин с той же моделью.",
  "Если не уверен, что нашёл ту же самую модель, не подставляй похожую, так и скажи.",
  "Ничего не придумывай. Для каждого числа напиши, откуда оно: со страницы магазина или с какого сайта из поиска.",
].join("\n")

const SEARCH_FIRST_SYSTEM = [
  "Ты находишь габариты товара по ссылке из интернет-магазина: название, тип, ширину, глубину, высоту, размеры в упаковке, единицы измерения.",
  "Страницы этого магазина не открываются для чтения, поэтому сразу ищи габариты именно этой модели инструментом search: по названию и артикулу из адреса ссылки. Лучше всего карточка этого же магазина в выдаче, сайт производителя или другой магазин с той же моделью.",
  "Если не уверен, что нашёл ту же самую модель, не подставляй похожую, так и скажи.",
  "Ничего не придумывай. Для каждого числа напиши, откуда оно.",
].join("\n")

const SEARCH_FIRST_SITES = ["lemanapro.ru", "mvideo.ru", "dns-shop.ru"]

const SEARCH_CONFIDENCE_CAP = 0.6

const TITLE_CONFIDENCE_CAP = 0.4

const EXTRACT_SYSTEM = `Ты превращаешь заметки о товаре в точные данные.\n${RULES}`

const PHOTO_SYSTEM = `Ты читаешь скриншот или фото карточки товара и находишь его габариты.\n${RULES}`

const userError = (status: number, message: string) => new ApiError(status, message)

const blocked = () => userError(422, `Магазин не пустил на страницу. Пришлите скриншот характеристик. ${MANUAL}`)

const notFound = (where: string) => userError(422, `Не нашёл размеры ${where}. ${MANUAL}`)

function humanAiError(error: unknown): unknown {
  if (!(error instanceof AiError)) return error
  switch (error.code) {
    case "credits":
    case "budget":
      return userError(402, `ИИ на сегодня всё. ${MANUAL}`)
    case "busy":
    case "limit":
      return userError(429, `Слишком много запросов сразу. Попробуйте через несколько секунд. ${MANUAL}`)
    case "unavailable":
      return userError(503, `ИИ сейчас недоступен. ${MANUAL}`)
    case "incomplete":
      return userError(502, `ИИ не смог разобрать размеры. ${MANUAL}`)
    default:
      return error
  }
}

async function withAi<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (error) {
    throw humanAiError(error)
  }
}

function cleanUrl(link: string): string {
  const match = link.match(/https?:\/\/[^\s<>\u0022\u0027«»]+/i)
  if (!match) throw userError(400, `Это не похоже на ссылку на товар. Скопируйте её из магазина целиком. ${MANUAL}`)
  let url: WebUrl
  try {
    url = new WebUrl(match[0])
  } catch {
    throw userError(400, `Ссылка не открывается. Скопируйте её из магазина целиком. ${MANUAL}`)
  }
  url.hash = ""
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.test(key)) url.searchParams.delete(key)
  }
  const clean = url.toString()
  if (clean.length > MAX_URL_LENGTH) throw userError(400, `Ссылка слишком длинная. ${MANUAL}`)
  return clean
}

function siteOf(link: string | undefined): string | undefined {
  if (!link) return undefined
  try {
    return new WebUrl(link).toString().split("/")[2]?.replace(/^www\./, "")
  } catch {
    return undefined
  }
}

function toCm(value: number | null): number | undefined {
  if (value === null || !Number.isFinite(value) || value < MIN_CM || value > MAX_CM) return undefined
  return Math.round(value * 10) / 10
}

function toDims(width: number | null, depth: number | null, height: number | null): Dims | undefined {
  const size = { width: toCm(width), depth: toCm(depth), height: toCm(height) }
  if (size.width === undefined || size.depth === undefined || size.height === undefined) return undefined
  return { width: size.width, depth: size.depth, height: size.height }
}

function toDraft(data: Extracted, source: "link" | "photo", url?: string): ProductDraft | undefined {
  const size = toDims(data.widthCm, data.depthCm, data.heightCm)
  if (!data.found || !size) return undefined
  const packed = toDims(data.packedWidthCm, data.packedDepthCm, data.packedHeightCm)
  const reported = Number.isFinite(data.confidence) ? Math.min(1, Math.max(0, data.confidence)) : 0
  const titleOnly = data.fromTitleOnly === true
  const confidence = titleOnly ? Math.min(reported, TITLE_CONFIDENCE_CAP) : reported
  const where = data.foundWhere.trim()
  return {
    title: data.title.trim().slice(0, 120) || "Товар",
    category: data.category,
    size,
    ...(packed ? { packed } : {}),
    source,
    ...(url ? { url } : {}),
    confidence,
    foundWhere: (titleOnly ? `по названию товара, без характеристик: ${where}` : where).slice(0, 200),
  }
}

function searchFirst(link: string): boolean {
  const site = siteOf(link)
  return site !== undefined && SEARCH_FIRST_SITES.some(known => site === known || site.endsWith(`.${known}`))
}

export async function fromLink(link: string): Promise<ProductDraft> {
  const url = cleanUrl(link)
  const cached = await db.cachedProduct.where({ url }).first()
  if (cached?.rulesVersion === RULES_VERSION) return cached.draft

  const skipPage = searchFirst(url)
  const search = ai.webSearch({ maxUses: 3 })
  const page = await withAi(() =>
    ai.send({
      system: skipPage ? SEARCH_FIRST_SYSTEM : READ_SYSTEM,
      text: `Найди габариты этого товара.\n\n${url}`,
      tools: skipPage ? { search } : { page: ai.webFetch({ maxUses: 2 }), search },
      maxTokens: 1500,
    }),
  )
  const calls = page.calls ?? []
  const readPage = calls.some(call => call.tool === "page" && call.error === undefined)
  const searched = calls.some(call => call.tool === "search" && call.error === undefined)
  if (!readPage && !searched) throw blocked()
  if (!page.text.trim()) throw notFound("на странице")
  const fromPage = readPage && !searched
  const sourceSite = fromPage ? undefined : siteOf(page.sources?.find(source => !source.url.includes(siteOf(url) ?? "\u0000"))?.url ?? page.sources?.[0]?.url)

  const { data } = await withAi(() =>
    ai.send<Extracted>({
      system: EXTRACT_SYSTEM,
      text: `Ссылка: ${url}\n\nЧто нашлось на странице:\n${page.text}`,
      maxTokens: 600,
    }),
  )
  const found = toDraft(data, "link", url)
  if (!found) throw notFound(fromPage ? "на странице. Пришлите скриншот характеристик" : "ни на странице, ни в поиске. Пришлите скриншот характеристик")
  const draft = fromPage
    ? found
    : {
        ...found,
        confidence: Math.min(found.confidence, SEARCH_CONFIDENCE_CAP),
        foundWhere: `не со страницы магазина, по поиску${sourceSite ? ` (${sourceSite})` : ""}: ${found.foundWhere}`.slice(0, 200),
      }

  await db.cachedProduct.upsert({ url }, { draft, rulesVersion: RULES_VERSION })
  return draft
}

export async function fromPhoto(photo: File): Promise<ProductDraft> {
  if (!photo.type.startsWith("image/")) throw userError(400, `Нужна картинка: скриншот или фото карточки товара. ${MANUAL}`)

  const { data } = await withAi(() =>
    ai.send<Extracted>({
      system: PHOTO_SYSTEM,
      text: "Найди на картинке габариты товара.",
      images: [photo],
      maxTokens: 600,
    }),
  )
  const draft = toDraft(data, "photo")
  if (!draft) throw notFound("на картинке. Сфотографируйте блок «Характеристики» поближе")
  return draft
}
