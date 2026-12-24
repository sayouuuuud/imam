// Read-only OCR preparation for editorial review of the downloaded book PDFs.
// The resulting text is evidence, not an approved description or quotation.
import { spawn } from "node:child_process"
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import path from "node:path"

const [directory, tessdata] = process.argv.slice(2)
if (!directory || !tessdata) throw new Error("Provide a private book review directory and a Tesseract language-data directory")
const files = (await readdir(directory)).filter((name) => /^[0-9a-f-]{36}\.pdf$/i.test(name)).sort()

function command(program, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ["ignore", "pipe", "pipe"] })
    let stdout = "", stderr = ""
    child.stdout.on("data", (chunk) => { stdout += chunk })
    child.stderr.on("data", (chunk) => { stderr += chunk })
    child.on("error", reject)
    child.on("close", (code) => code === 0 ? resolve(stdout) : reject(new Error(`${program} exited ${code}: ${stderr.slice(0, 300)}`)))
  })
}

let complete = 0
for (const file of files) {
  const id = file.slice(0, -4)
  const reportPath = path.join(directory, `${id}.ocr.json`)
  try {
    const prior = JSON.parse(await readFile(reportPath, "utf8"))
    if (prior.status === "extracted") { complete++; continue }
  } catch {}
  const temp = await mkdtemp(path.join(directory, ".ocr-"))
  let report = { id, status: "review" }
  try {
    const pdf = path.join(directory, file)
    const info = await command("pdfinfo", [pdf])
    const pages = Number(info.match(/^Pages:\s*(\d+)/m)?.[1])
    if (!pages) throw new Error("Could not determine page count")
    const start = pages > 1 ? 2 : 1
    const end = Math.min(pages, 4)
    await command("pdftoppm", ["-f", String(start), "-l", String(end), "-r", "135", "-png", pdf, path.join(temp, "page")])
    const images = (await readdir(temp)).filter((name) => name.endsWith(".png")).sort()
    const parts = []
    for (const [index, image] of images.entries()) {
      const text = await command("tesseract", [path.join(temp, image), "stdout", "--tessdata-dir", tessdata, "-l", "ara", "--psm", "6"])
      parts.push(`--- Page ${start + index} ---\n${text.trim()}`)
    }
    const text = parts.join("\n\n")
    await writeFile(path.join(directory, `${id}.ocr.txt`), text, { mode: 0o600 })
    report = { id, status: "extracted", sourcePages: [start, end], characters: text.length, textFile: `${id}.ocr.txt` }
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
  await writeFile(reportPath, JSON.stringify(report, null, 2), { mode: 0o600 })
  complete++
  if (complete % 5 === 0 || complete === files.length) console.log(`OCR prepared ${complete}/${files.length}`)
}
