import { test } from "node:test"
import assert from "node:assert/strict"
import { colors, statusFamilies, statusTone, touch } from "../constants/theme.ts"

function lum(h) {
  const c = h.replace("#", "")
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

// [name, foreground, background]  -> all are normal-size TEXT, so 4.5:1 (WCAG 2.x AA) is required.
const TEXT_PAIRS = [
  ["body text on card", colors.ink, colors.card],
  ["body text on paper", colors.ink, colors.paper],
  ["muted on card", colors.muted, colors.card],
  ["muted on paper", colors.muted, colors.paper],
  ["muted2 (placeholder) on card", colors.muted2, colors.card],
  ["green text on card", colors.goldStrong, colors.card],
  ["green text on paper", colors.goldStrong, colors.paper],
  ["green text on green-soft", colors.goldStrong, colors.goldSoft],
  ["success text on success-soft", colors.successStrong, colors.successSoft],
  ["label on primary (green) button", colors.onPrimary, colors.gold],
  ["label on secondary (charcoal) button", colors.white, colors.teal],
  ["label on danger button", colors.white, colors.dangerStrong],
  ["danger text on card", colors.dangerStrong, colors.card],
  ["danger text on danger-soft", colors.dangerStrong, colors.dangerSoft],
  ["warning text on card", colors.warning, colors.card],
  ["warning text on warning-soft", colors.warning, colors.warningSoft],
  ["info text on info-soft", colors.info, colors.infoSoft],
]

test("every text/background pair used by the design system meets WCAG AA (4.5:1)", () => {
  for (const [name, fg, bg] of TEXT_PAIRS) assert.ok(ratio(fg, bg) >= 4.5, `${name}: ${ratio(fg, bg).toFixed(2)}`)
})

test("every status family is readable and never colour-only (simulated is dashed)", () => {
  for (const [name, f] of Object.entries(statusFamilies)) assert.ok(ratio(f.fg, f.bg) >= 4.5, `${name}: ${ratio(f.fg, f.bg).toFixed(2)}`)
  assert.equal(statusFamilies.simulated.dashed, true)
})

test("brand green is a fill, not a text colour (documented: 2.5:1 on white)", () => {
  assert.ok(ratio(colors.gold, colors.card) < 3)
  assert.equal(colors.gold, "#38bc37")
  assert.equal(colors.ink, "#414140")
  assert.equal(colors.danger, "#f44336")
})

test("statusTone never shows simulated money as real success", () => {
  for (const s of ["SUCCESSFUL", "PAID", "REFUNDED"]) {
    assert.deepEqual(statusTone(s), { fg: statusFamilies.simulated.fg, bg: statusFamilies.simulated.bg }, s)
  }
  assert.equal(statusTone("COMPLETED").fg, statusFamilies.success.fg)
  assert.equal(statusTone("FAILED").fg, statusFamilies.danger.fg)
  assert.equal(statusTone("REFUND_PENDING").fg, statusFamilies.warning.fg)
  assert.equal(statusTone("SOMETHING_NEW").fg, statusFamilies.info.fg)
})

test("touch target token is at least 44", () => assert.ok(touch.min >= 44))
