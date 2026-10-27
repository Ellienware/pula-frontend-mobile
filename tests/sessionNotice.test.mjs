import { test } from "node:test"
import assert from "node:assert/strict"
import { markSessionExpired, consumeSessionExpired } from "../lib/sessionNotice.ts"

test("the notice is off by default, shows once after an expiry, then clears", () => {
  assert.equal(consumeSessionExpired(), false)
  markSessionExpired()
  assert.equal(consumeSessionExpired(), true)
  assert.equal(consumeSessionExpired(), false)
})
