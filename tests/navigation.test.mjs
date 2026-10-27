import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, relative } from "node:path"

const APP = "app"
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p] })
const files = walk(APP).filter((f) => f.endsWith(".tsx"))

// ---- route table from the file system (expo-router rules) -------------------------------------------------
function toPattern(file) {
  let segs = relative(APP, file).replace(/\.tsx$/, "").split("/")
  segs = segs.filter((s) => !/^\(.+\)$/.test(s)) // groups are not part of the URL
  if (segs[segs.length - 1] === "index") segs.pop()
  return "^/" + segs.map((s) => (/^\[.+\]$/.test(s) ? "[^/]+" : s.replace(/[.*+?^${}()|\\]/g, "\\$&"))).join("/") + "$"
}
const routable = files.filter((f) => !/_layout\.tsx$/.test(f) && !/\+not-found\.tsx$/.test(f))
const patterns = routable.map((f) => ({ file: f, re: new RegExp(toPattern(f).replace("^/$", "^/?$")) }))

test("the tab bar is exactly Home, Market, Ride, Savings, My PULA, in that order", () => {
  const src = readFileSync("app/(tabs)/_layout.tsx", "utf8")
  const decl = [...src.matchAll(/<Tabs\.Screen\s+name="([^"]+)"\s+options=\{\{([^}]*(?:\{[^}]*\}[^}]*)*)\}\}/g)]
  const visible = decl.filter((m) => !/href:\s*null/.test(m[2])).map((m) => ({ name: m[1], title: /title:\s*'([^']+)'/.exec(m[2])?.[1] }))
  assert.deepEqual(visible, [
    { name: "index", title: "Home" }, { name: "market/index", title: "Market" }, { name: "ride/index", title: "Ride" },
    { name: "circles/index", title: "Savings" }, { name: "profile", title: "My PULA" },
  ])
})

test("every file under (tabs) is declared, so none can silently appear as a sixth tab", () => {
  const src = readFileSync("app/(tabs)/_layout.tsx", "utf8")
  const declared = new Set([...src.matchAll(/<Tabs\.Screen\s+name="([^"]+)"/g)].map((m) => m[1]))
  const tabFiles = walk("app/(tabs)").filter((f) => f.endsWith(".tsx") && !f.endsWith("_layout.tsx")).map((f) => relative("app/(tabs)", f).replace(/\.tsx$/, ""))
  for (const t of tabFiles) assert.ok(declared.has(t), `undeclared tab route: ${t}`)
  for (const d of declared) assert.ok(tabFiles.includes(d), `declared but missing file: ${d}`)
})

test("every literal navigation target resolves to a real route (no dead links)", () => {
  const targets = []
  for (const f of files) {
    const src = readFileSync(f, "utf8")
    for (const m of src.matchAll(/(?:router|r)\.(?:push|replace)\(\s*([`'"])(\/[^`'"]*)\1/g)) targets.push([f, m[2]])
    for (const m of src.matchAll(/<Redirect\s+href=["'{`]+(\/[^"'`}]*)/g)) targets.push([f, m[1]])
    for (const m of src.matchAll(/<Link\s+href="(\/[^"]*)"/g)) targets.push([f, m[1]])
  }
  assert.ok(targets.length > 40, "expected to find many navigation targets, found " + targets.length)
  const dead = []
  for (let [f, t] of targets) {
    t = t.split("?")[0].replace(/\$\{[^}]*\}/g, "x").replace(/\/\([^)]*\)/g, "").replace(/\/$/, "") || "/"
    if (!patterns.some((p) => p.re.test(t))) dead.push(`${f} -> ${t}`)
  }
  assert.deepEqual(dead, [], "dead navigation targets:\n" + dead.join("\n"))
})

test("the primary Button cannot be pressed while loading (duplicate-submission guard)", () => {
  const src = readFileSync("components/Button.tsx", "utf8")
  assert.match(src, /disabled\s*\|\|\s*loading|loading\s*\|\|\s*disabled/)
})

test("money-moving screens use the confirm dialog or a submit guard", () => {
  const must = ["app/ride/pay-taxi.tsx", "app/circle/[id]/contribute.tsx", "app/wallet/send.tsx", "app/wallet/pay.tsx"]
  for (const f of must) {
    const src = readFileSync(f, "utf8")
    assert.match(src, /ConfirmDialog|useGuard|AttemptKey|attemptKey|isPending/, `${f} has no duplicate-submission guard`)
  }
})
