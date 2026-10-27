import { test } from "node:test"
import assert from "node:assert/strict"
import { emptyBulkForm, validateBulkForm, buildCreateRequest, deadlineFromDays } from "../lib/bulkCreateLogic.ts"

const ok = () => ({ ...emptyBulkForm(), productId: "p1", name: "  Maize meal  ", targetPacks: "120" })

test("a complete form has no errors", () => assert.deepEqual(validateBulkForm(ok()), {}))

test("missing product, name and bad quantity are all reported", () => {
  const e = validateBulkForm({ ...emptyBulkForm(), targetPacks: "0" })
  assert.ok(e.productId && e.name && e.targetPacks)
})

test("quantity must be a whole number, never a decimal, negative or text", () => {
  for (const v of ["1.5", "-3", "abc", "", "1e3", " "]) assert.ok(validateBulkForm({ ...ok(), targetPacks: v }).targetPacks, v)
  assert.equal(validateBulkForm({ ...ok(), targetPacks: " 25 " }).targetPacks, undefined)
})

test("the supplier minimum is checked when known (the server still enforces it)", () => {
  assert.match(validateBulkForm({ ...ok(), targetPacks: "5" }, 20).targetPacks, /minimum is 20/)
  assert.equal(validateBulkForm({ ...ok(), targetPacks: "20" }, 20).targetPacks, undefined)
})

test("at least one way to receive goods is required", () => {
  assert.ok(validateBulkForm({ ...ok(), allowSelfCollection: false }).fulfilment)
  assert.equal(validateBulkForm({ ...ok(), allowSelfCollection: false, allowPulaRide: true }).fulfilment, undefined)
})

test("request is trimmed, omits empty optionals, and sends no price", () => {
  const now = new Date("2026-10-25T08:00:00Z")
  const r = buildCreateRequest(ok(), now)
  assert.equal(r.name, "Maize meal")
  assert.equal(r.targetPacks, 120)
  assert.equal(r.deadline, "2026-11-01T23:59:59.000Z")
  assert.equal("description" in r, false)
  assert.equal("collectionNote" in r, false)
  assert.ok(!Object.keys(r).some((k) => /price/i.test(k)))
})

test("deadline is always in the future", () => {
  const now = new Date("2026-12-30T22:00:00Z")
  assert.ok(new Date(deadlineFromDays(now, 3)) > now)
  assert.equal(deadlineFromDays(now, 3), "2027-01-02T23:59:59.000Z")
})
