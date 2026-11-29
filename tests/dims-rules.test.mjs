import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import test from "node:test"

const endpoint = new URL("../server/dims.server.ts", import.meta.url).href
const stub = "data:text/javascript,export const db = {}"
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./db.server" && context.parentURL === endpoint) {
      return { url: stub, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})
const { fromLink } = await import(endpoint)
hooks.deregister()
const { db } = await import(stub)

globalThis.request = { session: 1 }
globalThis.ordered = async (key, run) => run()
db.failedLink = { where: () => ({ first: async () => null }), upsert: async () => ({ id: 1 }) }
db.recognition = { where: () => ({ count: async () => 0, deleteMany: async () => 0 }), insert: async () => ({ id: 1 }) }

const extracted = (extra = {}) => ({
  found: true, title: "Шкаф-купе", category: "wardrobe",
  widthCm: 150, depthCm: 45, heightCm: 210,
  packedWidthCm: null, packedDepthCm: null, packedHeightCm: null,
  foundWhere: "характеристики: 150×45×210 см", confidence: 0.9, fromTitleOnly: false,
  ...extra,
})

const run = async (mock, url, data, calls, sources) => {
  db.cachedProduct = { where: () => ({ first: async () => null }), upsert: async () => {} }
  const send = mock.fn(async ({ tools }) => tools
    ? { stop: "end", text: "Ш×В×Г 150×210×45 см", calls, sources }
    : { data })
  globalThis.ai = { webFetch: () => ({ kind: "page" }), webSearch: () => ({ kind: "search" }), send }
  try {
    return { draft: await fromLink(url), send }
  } finally {
    delete globalThis.ai
  }
}

for (const url of [
  "https://tver.lemanapro.ru/product/shkaf-kupe-91690041/",
  "https://www.mvideo.ru/products/holodilnik-lg-ga-e429smrz-20045667/specification",
  "https://www.dns-shop.ru/product/1234/stiralnaya-mashina/",
]) {
  test(`fromLink goes straight to search for ${new URL(url).hostname}`, async ({ mock }) => {
    const { draft, send } = await run(mock, url, extracted(), [{ tool: "search", result: { sources: [] } }])
    const tools = send.mock.calls[0].arguments[0].tools
    assert.deepEqual(Object.keys(tools), ["search"])
    assert.ok(draft.confidence <= 0.6)
    assert.match(draft.foundWhere, /^не со страницы магазина, по поиску/)
  })
}

for (const url of [
  "https://hoff.ru/catalog/divan_chester_id4809834/",
  "https://www.wildberries.ru/catalog/11481372/detail.aspx",
  "https://www.ozon.ru/product/divan-odos-339855468/",
]) {
  test(`fromLink still reads the page first for ${new URL(url).hostname}`, async ({ mock }) => {
    const { draft, send } = await run(mock, url, extracted(), [{ tool: "page", result: { url } }])
    assert.deepEqual(Object.keys(send.mock.calls[0].arguments[0].tools).sort(), ["page", "search"])
    assert.equal(draft.confidence, 0.9)
  })
}

test("dimensions taken only from the product name are capped at 0.4 and labelled", async ({ mock }) => {
  const { draft } = await run(mock, "https://hoff.ru/catalog/shkaf_150x45x210/",
    extracted({ fromTitleOnly: true, foundWhere: "название: 150x210x45 см" }), [{ tool: "page", result: {} }])
  assert.equal(draft.confidence, 0.4)
  assert.match(draft.foundWhere, /^по названию товара, без характеристик: /)
  assert.deepEqual(draft.size, { width: 150, depth: 45, height: 210 })
})

test("the draft includes durable web citations only once and does not attribute numbers to an arbitrary domain", async ({ mock }) => {
  const productUrl = "https://shop.example/wardrobe"
  const sourceUrl = "https://manufacturer.example/models/wardrobe"
  const calls = [
    { tool: "page", result: { url: productUrl } },
    { tool: "search", result: { sources: [{ url: "https://uncited.example/", title: "Uncited" }] } },
  ]
  const sources = [
    { url: sourceUrl, title: "  Карточка производителя  " },
    { url: sourceUrl, title: "Дубликат" },
    { url: "file:///tmp/example", title: "Локальный файл" },
    { url: "https://user@example.com/", title: "Личные данные" },
  ]
  const { draft } = await run(mock, productUrl, extracted(), calls, sources)
  assert.deepEqual(draft.sources, [{ url: sourceUrl, title: "Карточка производителя" }])
  assert.match(draft.foundWhere, /^карточка и поиск:/)
  assert.equal(draft.confidence, 0.6)
})
