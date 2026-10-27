import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] })
const files = [...walk("app"), ...walk("components")].filter((f) => f.endsWith(".tsx"))

// Returns the full opening tag for each occurrence, tracking {} so arrow functions inside props don't end it early.
function tags(src, name) {
  const out = []
  for (const m of src.matchAll(new RegExp(`<${name}\\b`, "g"))) {
    let i = m.index + name.length + 1, depth = 0
    for (; i < src.length; i++) {
      const c = src[i]
      if (c === "{") depth++
      else if (c === "}") depth--
      else if (c === ">" && depth === 0 && src[i - 1] !== "=") break
    }
    out.push({ line: src.slice(0, m.index).split("\n").length, text: src.slice(m.index, i + 1) })
  }
  return out
}

test("every TextInput has an accessibility label", () => {
  const bad = []
  for (const f of files) for (const t of tags(readFileSync(f, "utf8"), "TextInput")) if (!t.text.includes("accessibilityLabel")) bad.push(`${f}:${t.line}`)
  assert.deepEqual(bad, [], "inputs without a label:\n" + bad.join("\n"))
})

test("every pressable with an onPress declares an accessibility role", () => {
  const bad = []
  for (const f of files) for (const t of tags(readFileSync(f, "utf8"), "Pressable")) if (t.text.includes("onPress") && !t.text.includes("accessibilityRole")) bad.push(`${f}:${t.line}`)
  assert.deepEqual(bad, [], "pressables without a role:\n" + bad.join("\n"))
})

test("the app no longer relies on emoji for navigation or action icons", () => {
  const rx = /[\u{1F300}-\u{1FAFF}]/u
  const allowed = new Set(["app/ask-pula.tsx"]) // voice/photo controls keep their own labelled controls
  const hits = []
  for (const f of files) {
    if (allowed.has(f)) continue
    readFileSync(f, "utf8").split("\n").forEach((l, i) => { if (rx.test(l) && !l.trim().startsWith("*") && !l.trim().startsWith("//")) hits.push(`${f}:${i + 1}`) })
  }
  assert.deepEqual(hits, [], "emoji still used as icons:\n" + hits.join("\n"))
})

test("input labels name the field; they are never copied example text (e.g. 'Jane Doe', '0.00')", () => {
  const bad = []
  for (const f of files) {
    for (const t of tags(readFileSync(f, "utf8"), "TextInput")) {
      const m = /accessibilityLabel="([^"]*)"/.exec(t.text)
      if (m && /(e\.g\.|@example|\d{2,}|^\d|Jane Doe|0\.00|At least)/.test(m[1])) bad.push(`${f}:${t.line} "${m[1]}"`)
    }
  }
  assert.deepEqual(bad, [], "example-style labels:\n" + bad.join("\n"))
})
