import { test } from "node:test"
import assert from "node:assert/strict"
import { workspaceEntry, showAdminEntry } from "../lib/workspaceEntry.ts"

test("a business owner sees the business workspace", () => {
  assert.equal(workspaceEntry({ hasBusiness: true, assignmentCount: 0 }), "owner")
  assert.equal(workspaceEntry({ hasBusiness: true, assignmentCount: null }), "owner")
})

test("branch staff without their own business see the branch workspace", () => {
  assert.equal(workspaceEntry({ hasBusiness: false, assignmentCount: 2 }), "staff")
})

test("an everyday user only gets a quiet 'start a business' entry", () => {
  assert.equal(workspaceEntry({ hasBusiness: false, assignmentCount: 0 }), "start")
})

test("while loading or after a failed lookup nothing is guessed", () => {
  assert.equal(workspaceEntry({ hasBusiness: null, assignmentCount: null }), "unknown")
  assert.equal(workspaceEntry({ hasBusiness: false, assignmentCount: null }), "unknown")
  assert.equal(workspaceEntry({ hasBusiness: null, assignmentCount: 0 }), "unknown")
})

test("admin entry shows only for an explicit ADMIN role", () => {
  assert.equal(showAdminEntry("ADMIN"), true)
  for (const r of ["USER", "admin", "", null, undefined, "SUPERUSER"]) assert.equal(showAdminEntry(r), false, String(r))
})
