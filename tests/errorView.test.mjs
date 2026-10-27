import { test } from "node:test"
import assert from "node:assert/strict"
import { describeFailure } from "../lib/errorView.ts"

test("permission problems are never presented as retryable outages", () => {
  const v = describeFailure({ status: 403 })
  assert.equal(v.kind, "forbidden")
  assert.equal(v.retryable, false)
  assert.match(v.title, /don't have access/i)
})
test("network and timeout failures are their own state and say nothing was changed", () => {
  const v = describeFailure({ network: true })
  assert.equal(v.kind, "offline")
  assert.equal(v.retryable, true)
  assert.match(v.message, /nothing was changed/i)
})
test("404 does not reveal whether another account's record exists", () => {
  const v = describeFailure({ status: 404 })
  assert.match(v.message, /may not belong to your account/i)
  assert.equal(v.retryable, false)
})
test("server errors defer to the screen's message and offer retry", () => {
  for (const s of [500, 502, 503]) {
    const v = describeFailure({ status: s })
    assert.equal(v.kind, "server"); assert.equal(v.message, null); assert.equal(v.retryable, true)
  }
})
test("conflict and rate-limit have specific guidance; unknown falls back safely", () => {
  assert.equal(describeFailure({ status: 409 }).kind, "conflict")
  assert.equal(describeFailure({ status: 429 }).kind, "rate_limited")
  assert.equal(describeFailure({}).kind, "unknown")
  assert.equal(describeFailure({ status: 400 }).kind, "unknown")
})
