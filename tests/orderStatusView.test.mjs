import { test } from "node:test"
import assert from "node:assert/strict"
import { orderStatusBreakdown } from "../lib/orderStatusView.ts"

const ALL = ["PENDING_PAYMENT", "PAYMENT_PROCESSING", "PAID", "PROCESSING", "READY", "COMPLETED", "CANCELLED", "REFUND_PENDING", "REFUNDED"]

test("every backend order status has a breakdown with an order block and a summary", () => {
  for (const s of ALL) {
    const b = orderStatusBreakdown(s)
    assert.ok(b.order.label && b.summary.length > 10, s)
  }
})

test("a recorded payment is always labelled demo, never plain 'paid'", () => {
  for (const s of ["PAID", "PROCESSING", "READY", "COMPLETED", "REFUND_PENDING", "REFUNDED"]) {
    const b = orderStatusBreakdown(s)
    assert.match(b.payment.label, /demo/i, s)
    assert.equal(b.payment.family, "simulated", s)
  }
})

test("PAID is not shown as a finished order", () => {
  const b = orderStatusBreakdown("PAID")
  assert.match(b.order.label, /waiting for the seller/i)
  assert.match(b.summary, /not actually paid/i)
})

test("payment and refund are separate blocks", () => {
  assert.equal(orderStatusBreakdown("COMPLETED").refund, null)
  assert.equal(orderStatusBreakdown("REFUND_PENDING").refund.label, "Refund requested")
  assert.match(orderStatusBreakdown("REFUNDED").refund.label, /demo refund/i)
})

test("CANCELLED does not guess whether money was taken", () => {
  assert.equal(orderStatusBreakdown("CANCELLED").payment, null)
  assert.equal(orderStatusBreakdown("PENDING_PAYMENT").payment.label, "Awaiting payment")
})

test("unknown statuses are handled without throwing", () => {
  const b = orderStatusBreakdown("SOMETHING_NEW")
  assert.equal(b.payment, null)
  assert.equal(b.order.label, "Something new")
})
