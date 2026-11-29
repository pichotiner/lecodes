import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const folder = resolve(process.argv[2] ?? "")
const expectedFile = join(folder, "expected.json")
if (!process.argv[2] || !existsSync(expectedFile)) {
  console.error("Запуск: node docs/release/photo-check.mjs <папка со скриншотами и expected.json>")
  process.exit(1)
}

const expected = JSON.parse(readFileSync(expectedFile, "utf8"))
const images = readdirSync(folder).filter(name => /\.(png|jpe?g|webp|heic)$/i.test(name) && expected[name])
const missing = Object.keys(expected).filter(name => !images.includes(name))
if (missing.length) console.error(`Нет файлов: ${missing.join(", ")}`)

const project = fileURLToPath(new URL("../..", import.meta.url))
const work = mkdtempSync(join(tmpdir(), "photo-check-"))
const flowFile = join(folder, ".photo-check.flow.json")
const MIN_GAP_MS = 16000

const nodes = (node, found = []) => {
  if (Array.isArray(node)) node.forEach(child => nodes(child, found))
  else if (node && typeof node === "object") {
    if (node.name) found.push(node)
    Object.values(node).forEach(child => nodes(child, found))
  }
  return found
}

const cm = text => Number(String(text ?? "").replace(",", "."))
const show = size => size.map(value => String(value).replace(".", ",")).join("×")
const sleep = ms => new Promise(done => setTimeout(done, ms))

const check = image => {
  const out = join(work, `${basename(image)}.json`)
  writeFileSync(flowFile, JSON.stringify({ steps: [
    { tap: "home-add", expect: { screen: "add" } },
    { tap: "add-photo", pick: image, timeout: 90000, expect: { notText: "Ищем размеры в карточке товара" }, json: out },
  ] }))
  const leftovers = ["failure.json", "failure.png"].filter(name => !existsSync(join(project, name)))
  const started = Date.now()
  const run = process.platform === "win32"
    ? spawnSync(`lecodes render --script "${flowFile}" --timeout 120000`, { cwd: project, encoding: "utf8", shell: true })
    : spawnSync("lecodes", ["render", "--script", flowFile, "--timeout", "120000"], { cwd: project, encoding: "utf8" })
  const seconds = Math.round((Date.now() - started) / 1000)
  leftovers.forEach(name => rmSync(join(project, name), { force: true }))
  if (!existsSync(out)) return { error: (run.stdout + run.stderr).split("\n").filter(line => line.includes("✗")).join(" ") || "рендер не дошёл до ответа", seconds }
  const named = Object.fromEntries(nodes(JSON.parse(readFileSync(out, "utf8"))).map(node => [node.name, node]))
  if (!named["dims-width"]) return { error: named["add-status"]?.text ?? "нет ответа", seconds }
  return {
    size: ["dims-width", "dims-depth", "dims-height"].map(name => cm(named[name].value)),
    confidence: named["dims-confidence"]?.text?.replace("Уверенность ИИ: ", "") ?? "—",
    where: named["dims-origin"]?.text ?? "—",
    seconds,
  }
}

const rows = []
let exact = 0
let lastStart = 0
for (const [index, image] of images.entries()) {
  await sleep(Math.max(0, lastStart + MIN_GAP_MS - Date.now()))
  lastStart = Date.now()
  const reference = expected[image]
  const result = check(image)
  const ok = result.size && result.size.every((value, axis) => Math.abs(value - reference.size[axis]) <= 0.1)
  if (ok) exact++
  const answer = result.size ? `${show(result.size)} ${ok ? "✓" : "✗"}` : `нет: ${result.error}`
  const row = `| ${String(index + 1).padStart(2, "0")} | ${reference.shop} | ${reference.item} | ${show(reference.size)} | ${answer} | ${result.confidence ?? "—"} | ${result.seconds} с | ${result.where ?? "—"} |`
  rows.push(row)
  console.error(row)
}
rmSync(flowFile, { force: true })
rmSync(work, { recursive: true, force: true })

console.log(`**Итог: ${exact} из ${images.length} точных** по скриншотам.\n`)
console.log("| № | Магазин | Товар | Эталон Ш×Г×В | Ответ Ш×Г×В | Уверенность | Время | Где нашёл |")
console.log("|---|---|---|---|---|---|---|---|")
rows.forEach(row => console.log(row))
