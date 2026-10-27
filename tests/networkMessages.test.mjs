import { test } from "node:test"
import assert from "node:assert/strict"
import { networkErrorMessage, isWriteMethod } from "../lib/networkMessages.ts"

test("reads can simply be retried", () => {
  for (const m of [undefined, "GET", "get"]) assert.match(networkErrorMessage(m), /try again\.$/)
})
test("writes never tell the user to just retry", () => {
  for (const m of ["POST", "PUT", "PATCH", "DELETE", "post"]) {
    assert.equal(isWriteMethod(m), true)
    assert.match(networkErrorMessage(m), /can't confirm this went through/)
    assert.match(networkErrorMessage(m), /before trying again/)
  }
})
