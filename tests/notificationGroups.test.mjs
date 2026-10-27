import { test } from "node:test"
import assert from "node:assert/strict"
import { groupNotifications } from "../lib/notificationGroups.ts"

const now = new Date(2026, 9, 25, 14, 0, 0) // local 25 Oct 2026, 14:00
const at = (d, h) => new Date(2026, 9, d, h, 0, 0).toISOString()

test("items land in Today / Yesterday / Earlier, newest first, nothing lost", () => {
  const items = [
    { id: "a", createdAt: at(25, 9) }, { id: "b", createdAt: at(24, 22) }, { id: "c", createdAt: at(20, 8) },
    { id: "d", createdAt: at(25, 13) }, { id: "e", createdAt: at(24, 1) },
  ]
  const g = groupNotifications(items, now)
  assert.deepEqual(g.map((s) => s.title), ["Today", "Yesterday", "Earlier"])
  assert.deepEqual(g[0].data.map((n) => n.id), ["d", "a"])
  assert.deepEqual(g[1].data.map((n) => n.id), ["b", "e"])
  assert.deepEqual(g[2].data.map((n) => n.id), ["c"])
  assert.equal(g.reduce((n, s) => n + s.data.length, 0), items.length)
})
test("empty sections are omitted and bad data/dates never throw", () => {
  assert.deepEqual(groupNotifications([], now), [])
  assert.deepEqual(groupNotifications(null, now), [])
  const g = groupNotifications([{ id: "x", createdAt: "not a date" }], now)
  assert.deepEqual(g.map((s) => s.title), ["Earlier"])
})
