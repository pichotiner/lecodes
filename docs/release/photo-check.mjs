import { spawnSync } from "node:child_process"
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const folder = resolve(process.argv[2] ?? "")
const expectedFile = join(folder, "expected.json")
if (!process.argv[2] || !existsSync(expectedFile)) {
  console.error("Запуск: node docs/release/photo-check.mjs <папка со скриншотами и expected.json>")
  process.exit(1)
}

const fail = message => {
  console.error(message)
  process.exit(1)
}

let expected
try {
  expected = JSON.parse(readFileSync(expectedFile, "utf8"))
} catch {
  fail("Не удалось прочитать expected.json: проверьте формат JSON.")
}
if (!expected || typeof expected !== "object" || Array.isArray(expected)) fail("expected.json должен содержать объект с эталонами.")
const images = Object.keys(expected)
if (!images.length) fail("В expected.json нет ни одной карточки.")

const files = new Set(readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isFile()).map(entry => entry.name))
for (const name of images) {
  const row = expected[name]
  if (!/\.(png|jpe?g|webp|heic)$/i.test(name) || !files.has(name)) fail(`Не найден файл изображения: ${name}`)
  if (!row || typeof row.shop !== "string" || !row.shop.trim() || typeof row.item !== "string" || !row.item.trim() ||
      !Array.isArray(row.size) || row.size.length !== 3 || !row.size.every(n => Number.isFinite(n) && n >= 0.1 && n <= 1000)) {
    fail(`Неверный эталон ${name}: нужны shop, item и три числа Ш×Г×В в сантиметрах.`)
  }
}

const project = fileURLToPath(new URL("../..", import.meta.url))
const work = mkdtempSync(join(tmpdir(), "photo-check-"))
const flowFile = join(work, "photo-check.flow.json")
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

const check = (image, index) => {
  const input = `${index}-${basename(image)}`
  const out = join(work, `${index}.json`)
  copyFileSync(join(folder, image), join(work, input))
  writeFileSync(flowFile, JSON.stringify({ steps: [
    { tap: "home-add", expect: { screen: "add" } },
    { tap: "add-photo", pick: input, timeout: 90000, expect: { notText: "Ищем размеры в карточке товара" }, json: out },
  ] }))
  const started = Date.now()
  const options = { cwd: project, encoding: "utf8", timeout: 130000 }
  const run = process.platform === "win32"
    ? spawnSync(`lecodes render --script "${flowFile}" --timeout 120000`, { ...options, shell: true })
    : spawnSync("lecodes", ["render", "--script", flowFile, "--timeout", "120000"], options)
  const seconds = Math.round((Date.now() - started) / 1000)
  if (run.status !== 0 || !existsSync(out)) {
    const log = `${run.stdout ?? ""}\n${run.stderr ?? ""}`
    return { error: run.error?.message || log.split("\n").filter(line => line.includes("✗")).join(" ") || "рендер не дошёл до ответа; проверьте lecodes login и запуск CLI", seconds }
  }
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
let noAnswer = 0
let lastStart = 0
try {
  for (const [index, image] of images.entries()) {
    await sleep(Math.max(0, lastStart + MIN_GAP_MS - Date.now()))
    lastStart = Date.now()
    const reference = expected[image]
    const result = check(image, index)
    const ok = result.size && result.size.every((value, axis) => Math.abs(value - reference.size[axis]) <= 0.1 + 1e-9)
    if (ok) exact++
    if (!result.size) noAnswer++
    const answer = result.size ? `${show(result.size)} ${ok ? "✓" : "✗"}` : `нет: ${result.error}`
    const fields = [String(index + 1).padStart(2, "0"), reference.shop, reference.item, show(reference.size), answer, result.confidence ?? "—", `${result.seconds} с`, result.where ?? "—"]
    const row = `| ${fields.map(field => field.replace(/\|/g, "\\|").replace(/\r?\n/g, " ")).join(" | ")} |`
    rows.push(row)
    console.error(row)
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}

console.log(`**Итог: ${exact} из ${images.length} точных** по скриншотам; с ошибкой в размерах: ${images.length - exact - noAnswer}, без ответа: ${noAnswer}.\n`)
console.log("| № | Магазин | Товар | Эталон Ш×Г×В | Ответ Ш×Г×В | Уверенность | Время | Где нашёл |")
console.log("|---|---|---|---|---|---|---|---|")
rows.forEach(row => console.log(row))
