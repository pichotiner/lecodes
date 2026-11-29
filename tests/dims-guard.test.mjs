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
const { fromLink, fromPhoto } = await import(endpoint)
hooks.deregister()
const { db } = await import(stub)

globalThis.ApiError = class extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
globalThis.AiError = class extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}
globalThis.ordered = async (key, run) => run()

const matches = (row, where) => Object.entries(where).every(([key, rule]) => {
  const value = row[key]
  if (rule !== null && typeof rule === "object") {
    return (rule.$gt === undefined || value > rule.$gt) && (rule.$lte === undefined || value <= rule.$lte)
  }
  return value === rule
})

const table = () => {
  let rows = []
  return {
    where: where => ({
      first: async () => rows.find(row => matches(row, where)) ?? null,
      count: async () => rows.filter(row => matches(row, where)).length,
      deleteMany: async () => {
        const before = rows.length
        rows = rows.filter(row => !matches(row, where))
        return before - rows.length
      },
    }),
    insert: async values => {
      rows.push({ ...values })
      return { id: rows.length }
    },
    upsert: async (key, values) => {
      const row = rows.find(row => matches(row, key))
      if (row) Object.assign(row, values)
      else rows.push({ ...key, ...values })
      return { id: rows.length }
    },
  }
}

const extracted = {
  found: true, title: "Комод", category: "other",
  widthCm: 120, depthCm: 42, heightCm: 78,
  packedWidthCm: null, packedDepthCm: null, packedHeightCm: null,
  foundWhere: "характеристики: 120×42×78 см", confidence: 0.9, fromTitleOnly: false,
}

const setup = (mock, send) => {
  let now = Date.UTC(2026, 10, 29, 12)
  mock.method(Date, "now", () => now)
  db.cachedProduct = table()
  db.failedLink = table()
  db.recognition = table()
  globalThis.request = { session: 1 }
  globalThis.ai = { webFetch: () => ({}), webSearch: () => ({}), send: mock.fn(send) }
  return { send: globalThis.ai.send, later: ms => { now += ms } }
}

const unavailable = async () => {
  throw new AiError("unavailable", "no model")
}

const status = code => error => error.status === code

test("a link the shop refused is answered from memory for 10 minutes, then tried again", async ({ mock }) => {
  const { send, later } = setup(mock, async () => ({ text: "", calls: [] }))
  const link = "https://www.hoff.ru/catalog/divan_chester/?utm_source=test"
  await assert.rejects(fromLink(link), error => status(422)(error) && /не пустил/.test(error.message))
  later(5 * 60 * 1000)
  await assert.rejects(fromLink(link), error => status(422)(error) && /не пустил/.test(error.message))
  assert.equal(send.mock.callCount(), 1)
  later(6 * 60 * 1000)
  await assert.rejects(fromLink(link), status(422))
  assert.equal(send.mock.callCount(), 2)
})

test("an unavailable AI is not remembered: the next tap asks again", async ({ mock }) => {
  const { send } = setup(mock, unavailable)
  await assert.rejects(fromLink("https://shop.example/dresser"), status(503))
  await assert.rejects(fromLink("https://shop.example/dresser"), status(503))
  assert.equal(send.mock.callCount(), 2)
})

test("a reply the AI could not parse is not remembered: the next tap asks again", async ({ mock }) => {
  const { send } = setup(mock, async () => { throw new AiError("incomplete", "cut off") })
  await assert.rejects(fromLink("https://shop.example/dresser"), status(502))
  await assert.rejects(fromLink("https://shop.example/dresser"), status(502))
  assert.equal(send.mock.callCount(), 2)
})

test("one device gets 4 recognitions a minute, links and pictures together", async ({ mock }) => {
  const { send, later } = setup(mock, unavailable)
  const photo = { type: "image/png" }
  for (const n of [1, 2, 3]) await assert.rejects(fromLink(`https://shop.example/${n}`), status(503))
  await assert.rejects(fromPhoto(photo), status(503))
  await assert.rejects(fromLink("https://shop.example/5"), error => status(429)(error) && /4 раз в минуту/.test(error.message))
  await assert.rejects(fromPhoto(photo), status(429))
  assert.equal(send.mock.callCount(), 4)

  globalThis.request = { session: 2 }
  await assert.rejects(fromLink("https://shop.example/5"), status(503))
  assert.equal(send.mock.callCount(), 5)

  globalThis.request = { session: 1 }
  later(61 * 1000)
  await assert.rejects(fromLink("https://shop.example/5"), status(503))
  assert.equal(send.mock.callCount(), 6)
})

test("a link already recognised does not count against the limit", async ({ mock }) => {
  const { send } = setup(mock, async ({ tools }) => tools
    ? { text: "Комод Ш×Г×В 120×42×78 см", calls: [{ tool: "page", result: {} }] }
    : { data: extracted })
  for (let n = 0; n < 10; n++) {
    const draft = await fromLink("https://shop.example/dresser")
    assert.deepEqual(draft.size, { width: 120, depth: 42, height: 78 })
  }
  assert.equal(send.mock.callCount(), 2)
})
