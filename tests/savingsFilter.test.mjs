import { test } from "node:test"
import assert from "node:assert/strict"
import { filterSavings, emptySavingsMessage } from "../lib/savingsFilter.ts"

const data = [{ id: 1, type: "STOKVEL" }, { id: 2, type: "SAVINGS" }, { id: 3, type: "ROTATING" }, { id: 4, type: "STOKVEL" }]

test("stokvels and circles are split, never lost or duplicated", () => {
  const s = filterSavings(data, "STOKVELS").map((c) => c.id)
  const c = filterSavings(data, "CIRCLES").map((c) => c.id)
  assert.deepEqual(s, [1, 4])
  assert.deepEqual(c, [2, 3])
  assert.equal(filterSavings(data, "ALL").length, data.length)
  assert.equal(s.length + c.length, data.length)
})
test("missing data is an empty list, not a crash", () => {
  assert.deepEqual(filterSavings(null, "ALL"), [])
  assert.deepEqual(filterSavings(undefined, "STOKVELS"), [])
})
test("each filter has its own empty message", () => {
  const msgs = ["ALL", "CIRCLES", "STOKVELS"].map((f) => emptySavingsMessage(f).title)
  assert.equal(new Set(msgs).size, 3)
})
