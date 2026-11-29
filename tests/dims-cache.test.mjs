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

const url = "https://shop.example/dresser"
const extracted = {
  found: true, title: "Комод", category: "other",
  widthCm: 120, depthCm: 42, heightCm: 78,
  packedWidthCm: null, packedDepthCm: null, packedHeightCm: null,
  foundWhere: "Характеристики", confidence: 0.9,
}

for (const [name, version] of [["old", { rulesVersion: 0 }], ["unversioned", {}]]) {
  test(`fromLink refreshes an ${name} cache entry and reuses the replacement`, async ({ mock }) => {
    let row = { ...version, draft: { size: { width: 999, depth: 42, height: 78 } } }
    const upsert = mock.fn(async (where, values) => {
      assert.deepEqual(where, { url })
      row = values
    })
    db.cachedProduct = {
      where(where) {
        assert.deepEqual(where, { url })
        return { first: async () => row }
      },
      upsert,
    }
    const send = mock.fn(async ({ tools }) => tools
      ? { stop: "end", text: "Комод Ш×Г×В 120×42×78 см", calls: [{ tool: "page", result: { url } }] }
      : { data: extracted })
    globalThis.ai = { webFetch: () => ({}), webSearch: () => ({}), send }
    try {
      const fresh = await fromLink(`${url}?utm_source=test#specs`)
      assert.deepEqual(fresh.size, { width: 120, depth: 42, height: 78 })
      assert.ok(Number.isInteger(row.rulesVersion) && row.rulesVersion > 0)
      assert.deepEqual(row.draft, fresh)
      assert.deepEqual(await fromLink(url), fresh)
      assert.equal(send.mock.callCount(), 2)
      assert.equal(upsert.mock.callCount(), 1)
    } finally {
      delete globalThis.ai
    }
  })
}
