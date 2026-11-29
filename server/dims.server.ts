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
const RULES_VERSION = 3
const TRACKING_PARAMS = /^(utm_.*|gclid|yclid|fbclid|ysclid|_openstat|from|asb|asb2|at|sh)$/i

type WebUrl = {
  hash: string
  hostname: string
  protocol: string
  username: string
  password: string
  searchParams: { keys(): Iterable<string>; delete(key: string): void }
  toString(): string
}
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

const FAILED_LINK_TTL_MS = 10 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const REMEMBERED_FAILURES = [422]
const REJECTED_PAGE_ERRORS = ["url_not_accessible", "url_not_allowed", "unsupported_content_type"]

const RECOGNITIONS_PER_MINUTE = 4

const MINUTE_MS = 60 * 1000

const SEARCH_CONFIDENCE_CAP = 0.6

const TITLE_CONFIDENCE_CAP = 0.4

const activeLinks = new Map<string, Promise<ProductDraft>>()

const EXTRACT_SYSTEM = `Ты превращаешь заметки о товаре в точные данные.\n${RULES}`

const PHOTO_SYSTEM = `Ты читаешь скриншот или фото карточки товара и находишь его габариты.\n${RULES}`

const userError = (status: number, message: string) => new ApiError(status, message)

const blocked = () => userError(422, `Магазин не пустил на страницу. Пришлите скриншот характеристик. ${MANUAL}`)

const notFound = (where: string) => userError(422, `Не нашёл размеры ${where}. ${MANUAL}`)
const busy = () => userError(429, `Слишком много запросов сразу. Попробуйте через несколько секунд. ${MANUAL}`)
const unavailable = () => userError(503, `ИИ сейчас недоступен. ${MANUAL}`)
const incomplete = () => userError(502, `ИИ не смог разобрать размеры. ${MANUAL}`)

function humanAiError(error: unknown): unknown {
  if (!(error instanceof AiError)) return error
  switch (error.code) {
    case "credits":
    case "budget":
      return userError(402, `ИИ на сегодня всё. ${MANUAL}`)
    case "busy":
    case "limit":
      return busy()
    case "unavailable":
      return unavailable()
    case "incomplete":
      return incomplete()
    default:
      return error
  }
}

type Spent = { usage?: { input: number; output: number }; calls?: { tool: string }[] }

async function withAi<T extends Spent>(step: string, run: () => Promise<T>): Promise<T> {
  let reply: T
  try {
    reply = await run()
  } catch (error) {
    throw humanAiError(error)
  }
  const tools = (reply.calls ?? []).map(call => call.tool)
  const uses = (tool: string) => tools.filter(used => used === tool).length
  console.log(`ai ${step}: ${reply.usage?.input ?? 0} in, ${reply.usage?.output ?? 0} out, ${uses("search")} search, ${uses("page")} page`)
  return reply
}

function callerKey(): string | undefined {
  if (request.session !== undefined && request.session !== null) return `device:${request.session}`
  return request.ip ? `ip:${request.ip}` : undefined
}

async function countRecognition(): Promise<void> {
  const caller = callerKey()
  if (!caller) return
  await ordered(`recognition:${caller}`, async () => {
    const now = Date.now()
    const recent = await db.recognition.where({ caller, createdAt: { $gt: now - MINUTE_MS } }).count()
    if (recent >= RECOGNITIONS_PER_MINUTE) {
      throw userError(429, `Можно искать размеры не больше ${RECOGNITIONS_PER_MINUTE} раз в минуту. Подождите немного. ${MANUAL}`)
    }
    await db.recognition.where({ caller, createdAt: { $lte: now - MINUTE_MS } }).deleteMany()
    await db.recognition.insert({ caller, createdAt: now })
  })
}

async function recentFailure(url: string): Promise<ApiError | undefined> {
  const failed = await db.failedLink.where({ url, failedAt: { $gt: Date.now() - FAILED_LINK_TTL_MS } }).first()
  return failed ? userError(failed.status, failed.message) : undefined
}

async function rememberFailure(url: string, error: unknown): Promise<void> {
  if (!(error instanceof ApiError) || !REMEMBERED_FAILURES.includes(error.status)) return
  try {
    await db.failedLink.upsert({ url }, { status: error.status, message: error.message, failedAt: Date.now() })
  } catch {}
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
  if (url.username || url.password) throw userError(400, `Ссылка содержит данные для входа. Пришлите ссылку на общедоступную карточку. ${MANUAL}`)
  return clean
}

function siteOf(link: string): string | undefined {
  try {
    return new WebUrl(link).hostname.replace(/^www\./, "")
  } catch {
    return undefined
  }
}

function citedSources(sources: AiSource[] = []): NonNullable<ProductDraft["sources"]> {
  const links = new Map<string, { url: string; title: string }>()
  for (const source of sources) {
    try {
      const url = new WebUrl(source.url)
      if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) continue
      const href = url.toString()
      if (!links.has(href)) links.set(href, { url: href, title: source.title.trim().slice(0, 120) || url.hostname })
    } catch {}
  }
  return Array.from(links.values())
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
  const { result } = await ordered(`link:${url}`, async () => {
    const running = activeLinks.get(url)
    if (running) return { result: running }

    const cached = await db.cachedProduct.where({ url }).first()
    if (cached?.rulesVersion === RULES_VERSION) {
      const ttl = cached.draft.confidence <= SEARCH_CONFIDENCE_CAP ? DAY_MS : 7 * DAY_MS
      if (Date.now() - cached.createdAt < ttl) return { result: Promise.resolve(cached.draft) }
    }
    const failed = await recentFailure(url)
    if (failed) throw failed
    await countRecognition()

    const result = refreshLink(url).finally(() => activeLinks.delete(url))
    activeLinks.set(url, result)
    return { result }
  })
  return result
}

async function refreshLink(url: string): Promise<ProductDraft> {
  let draft: ProductDraft
  try {
    draft = await recognizeLink(url)
  } catch (error) {
    await rememberFailure(url, error)
    throw error
  }
  await db.cachedProduct.upsert({ url }, { draft, rulesVersion: RULES_VERSION, createdAt: Date.now() })
  return draft
}

function temporaryWebError(calls: AiToolCall[]): ApiError | undefined {
  const errors = calls.flatMap(call => call.error && !(call.tool === "page" && REJECTED_PAGE_ERRORS.includes(call.error)) ? [call.error] : [])
  if (errors.includes("too_many_requests")) return busy()
  if (errors.includes("unavailable")) return unavailable()
  if (errors.length) return incomplete()
}

async function recognizeLink(url: string): Promise<ProductDraft> {
  const skipPage = searchFirst(url)
  const search = ai.webSearch({ maxUses: 3 })
  const page = await withAi("link", () =>
    ai.send({
      system: skipPage ? SEARCH_FIRST_SYSTEM : READ_SYSTEM,
      text: `Найди габариты этого товара.\n\n${url}`,
      tools: skipPage ? { search } : { page: ai.webFetch({ maxUses: 2 }), search },
      maxTokens: 1500,
    }),
  )
  const calls = page.calls ?? []
  const webError = temporaryWebError(calls)
  if (page.stop !== "end") throw webError ?? incomplete()
  const readPage = calls.some(call => call.tool === "page" && call.result !== undefined)
  const searched = calls.some(call => call.tool === "search" && call.result !== undefined)
  if (!readPage && !searched) {
    if (webError) throw webError
    if (calls.some(call => call.tool === "page" && call.error && REJECTED_PAGE_ERRORS.includes(call.error))) throw blocked()
    throw incomplete()
  }
  if (!page.text.trim()) throw webError ?? incomplete()
  const fromPage = readPage && !searched
  const sources = citedSources(page.sources)

  const { data } = await withAi("extract", () =>
    ai.send<Extracted>({
      system: EXTRACT_SYSTEM,
      text: `Ссылка: ${url}\n\nЧто удалось найти:\n${page.text}`,
      maxTokens: 600,
    }),
  )
  const found = toDraft(data, "link", url)
  if (!found) throw webError ?? notFound(fromPage ? "на странице. Пришлите скриншот характеристик" : "по ссылке. Пришлите скриншот характеристик")
  const context = readPage ? "карточка и поиск" : "не со страницы магазина, по поиску"
  return {
    ...found,
    ...(sources.length ? { sources } : {}),
    confidence: fromPage ? found.confidence : Math.min(found.confidence, SEARCH_CONFIDENCE_CAP),
    foundWhere: fromPage ? found.foundWhere : `${context}: ${found.foundWhere}`.slice(0, 200),
  }
}

export async function fromPhoto(photo: File): Promise<ProductDraft> {
  if (!photo.type.startsWith("image/")) throw userError(400, `Нужна картинка: скриншот или фото карточки товара. ${MANUAL}`)
  await countRecognition()

  const { data } = await withAi("photo", () =>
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
