import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

/**
 * Structural guards: a person is added to a stokvel (or a member is approved) only from the handler that a confirmation dialog
 * triggers. Previewing a code, searching, scanning and opening a request never call a membership-changing API.
 */
const CHANGING = /stokvelMembershipApi\.(accept|requestToJoin|approve|reject|createLink|revokeLink|saveSettings)\(/

function enclosingFunction(lines, index) {
  for (let i = index; i >= 0; i--) {
    const m = lines[i].match(/^\s*(?:async function (\w+)|const (\w+) = (?:\(\) =>|async \()|function (\w+))/)
    if (m) return m[1] ?? m[2] ?? m[3]
  }
  return null
}

function callSites(file) {
  const lines = readFileSync(new URL(file, import.meta.url), "utf8").split("\n")
  const out = []
  lines.forEach((l, i) => { const m = l.match(CHANGING); if (m) out.push({ fn: enclosingFunction(lines, i), call: m[1] }) })
  return out
}

test("joining with a code happens only in the confirm handler behind the confirmation dialog", () => {
  assert.deepEqual(callSites("../app/stokvel/join.tsx"), [{ fn: "confirm", call: "accept" }])
  const src = readFileSync(new URL("../app/stokvel/join.tsx", import.meta.url), "utf8")
  assert.match(src, /<ConfirmDialog/)
  assert.match(src, /onConfirm=\{confirm\}/)
  assert.ok(src.includes("stokvelMembershipApi.preview("), "opening a code previews")
})

test("asking to join from Discover happens only in the send handler behind the confirmation dialog", () => {
  assert.deepEqual(callSites("../app/stokvel/discover.tsx"), [{ fn: "send", call: "requestToJoin" }])
  assert.match(readFileSync(new URL("../app/stokvel/discover.tsx", import.meta.url), "utf8"), /onConfirm=\{send\}/)
})

test("approving, declining, inviting and settings changes run only from their handlers", () => {
  const sites = callSites("../app/stokvel/membership.tsx")
  const byFn = new Map()
  for (const s of sites) byFn.set(s.fn, [...(byFn.get(s.fn) ?? []), s.call])
  assert.deepEqual(byFn.get("decide")?.sort(), ["approve", "reject"])
  assert.deepEqual(byFn.get("revoke"), ["revokeLink"])
  assert.deepEqual(byFn.get("makeLink"), ["createLink"])
  assert.deepEqual(byFn.get("save"), ["saveSettings"])
  assert.equal(sites.length, 5)
  const src = readFileSync(new URL("../app/stokvel/membership.tsx", import.meta.url), "utf8")
  assert.match(src, /onConfirm=\{decide\}/)
  assert.match(src, /onConfirm=\{revoke\}/)
})

test("the members list and create screen never call a membership-changing API; creation uses the stokvel API", () => {
  for (const f of ["../app/stokvel/members.tsx", "../app/stokvel/create.tsx"]) assert.equal(callSites(f).length, 0, f)
  const create = readFileSync(new URL("../app/stokvel/create.tsx", import.meta.url), "utf8")
  assert.match(create, /stokvelMembershipApi\.create\(/)
  assert.doesNotMatch(create, /circleApi|\/circles/)
  const api = readFileSync(new URL("../services/stokvelMembershipApi.ts", import.meta.url), "utf8")
  assert.match(api, /apiRequest<\{ circleId: string \}>\(S,/, "POST /stokvels")
  assert.doesNotMatch(api, /ownerId|ownerUserId|applicantId/)
})
