import assert from "node:assert/strict"
import { AsyncLocalStorage } from "node:async_hooks"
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
const locks = new Map()
globalThis.ordered = (key, run) => {
  const task = (locks.get(key) ?? Promise.resolve()).then(run)
  const tail = task.catch(() => {})
  locks.set(key, tail)
  void tail.then(() => { if (locks.get(key) === tail) locks.delete(key) })
  return task
}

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

const foundOnPage = {
  stop: "end",
  text: "Комод Ш×Г×В 120×42×78 см",
  calls: [{ tool: "page", result: { url: "https://shop.example/dresser" } }],
}

test("a link the shop refused is answered from memory for 10 minutes, then tried again", async ({ mock }) => {
  const { send, later } = setup(mock, async () => ({ stop: "end", text: "", calls: [{ tool: "page", error: "url_not_accessible" }] }))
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

for (const [error, code] of [["too_many_requests", 429], ["unavailable", 503], ["max_uses_exceeded", 502]]) {
  test(`web tool failure ${error} stays retryable across devices`, async ({ mock }) => {
    const { send } = setup(mock, async () => ({ stop: "end", text: "", calls: [{ tool: "search", error }] }))
    const link = "https://www.dns-shop.ru/product/example/"
    await assert.rejects(fromLink(link), status(code))
    globalThis.request = { session: 2 }
    await assert.rejects(fromLink(link), status(code))
    assert.equal(send.mock.callCount(), 2)
  })
}

test("when the page has no dimensions and search failed temporarily, retry stays available", async ({ mock }) => {
  const { send } = setup(mock, async ({ tools }) => tools
    ? { ...foundOnPage, calls: [...foundOnPage.calls, { tool: "search", error: "unavailable" }] }
    : { data: { ...extracted, found: false } })
  for (const attempt of [1, 2]) await assert.rejects(fromLink("https://shop.example/dresser"), status(503))
  assert.equal(send.mock.callCount(), 4)
})

test("a truncated web reply never reaches extraction or the cache", async ({ mock }) => {
  const { send } = setup(mock, async () => ({ ...foundOnPage, stop: "length" }))
  for (const attempt of [1, 2]) await assert.rejects(fromLink("https://shop.example/dresser"), status(502))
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
  const { send } = setup(mock, async ({ tools }) => tools ? foundOnPage : { data: extracted })
  for (let n = 0; n < 10; n++) {
    const draft = await fromLink("https://shop.example/dresser")
    assert.deepEqual(draft.size, { width: 120, depth: 42, height: 78 })
  }
  assert.equal(send.mock.callCount(), 2)
})

test("concurrent requests for the same uncached link share the AI reply and quota slot", async ({ mock }) => {
  const { send } = setup(mock, async ({ tools }) => {
    if (!tools) return { data: extracted }
    await new Promise(resolve => setImmediate(resolve))
    return foundOnPage
  })
  const url = "https://shop.example/dresser"
  const drafts = await Promise.all([fromLink(url), fromLink(`${url}?utm_source=share`)])
  assert.deepEqual(drafts[0], drafts[1])
  assert.equal(send.mock.callCount(), 2)
  assert.equal(await db.recognition.where({ caller: "device:1" }).count(), 1)
})

test("an exhausted caller does not prevent another device from recognizing the same link", async ({ mock }) => {
  const { send } = setup(mock, async ({ tools }) => tools ? foundOnPage : { data: extracted })
  for (const slot of [1, 2, 3, 4]) {
    await db.recognition.insert({ caller: "device:1", createdAt: Date.now() })
  }
  const caller = new AsyncLocalStorage()
  globalThis.request = { get session() { return caller.getStore() } }
  const url = "https://shop.example/dresser"
  const limited = assert.rejects(caller.run(1, () => fromLink(url)), status(429))
  const result = caller.run(2, () => fromLink(url))
  await limited
  assert.equal((await result).size.width, 120)
  assert.equal(send.mock.callCount(), 2)
})

for (const [confidence, days] of [[0.9, 7], [0.6, 1]]) {
  test(`a result with confidence ${confidence} refreshes at the ${days}-day limit`, async ({ mock }) => {
    let widthCm = 120
    const { send, later } = setup(mock, async ({ tools }) => tools ? foundOnPage : { data: { ...extracted, widthCm, confidence } })
    const url = "https://shop.example/dresser"
    assert.equal((await fromLink(url)).size.width, 120)
    later(days * 24 * 60 * 60 * 1000 - 1)
    widthCm = 121
    assert.equal((await fromLink(url)).size.width, 120)
    later(1)
    assert.equal((await fromLink(url)).size.width, 121)
    assert.equal((await fromLink(url)).size.width, 121)
    assert.equal(send.mock.callCount(), 4)
  })
}
