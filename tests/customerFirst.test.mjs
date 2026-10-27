import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

const read = (f) => readFileSync(f, "utf8")

test("customer surfaces (Home, Market, Services, Ride tabs) do not lead with merchant-management screens", () => {
  const merchant = /router\.push\(\s*[`'"]\/(seller|business\/new|services\/provider)/
  for (const f of ["app/(tabs)/index.tsx", "app/(tabs)/market/index.tsx", "app/services/index.tsx", "app/(tabs)/ride/index.tsx", "app/(tabs)/circles/index.tsx"]) {
    assert.doesNotMatch(read(f), merchant, `${f} links straight into a merchant screen`)
  }
})

test("Home quick actions are customer actions (no business-stock shortcut)", () => {
  const src = read("app/(tabs)/index.tsx")
  const block = src.slice(src.indexOf("const QUICK_ACTIONS"), src.indexOf("];", src.indexOf("const QUICK_ACTIONS")))
  assert.doesNotMatch(block, /market\/stock|Wholesale stock/)
  for (const label of ["Pay taxi", "Shop", "Save", "Wallet"]) assert.match(block, new RegExp(`label: '${label}'`))
})

test("merchant tools stay reachable, from the My PULA business section only", () => {
  const p = read("app/(tabs)/profile.tsx")
  assert.match(p, /router\.push\('\/seller'\)/)
  assert.match(p, /router\.push\('\/services\/provider'/)
  assert.match(p, /router\.push\('\/business\/new'\)/)
})

test("customer features are still present: wholesale/bulk in Market, orders, food, services, ride, wallet, savings", () => {
  const m = read("app/(tabs)/market/index.tsx")
  assert.match(m, /market\/stock/); assert.match(m, /router\.push\('\/bulk'\)/); assert.match(m, /market\/orders/)
  assert.match(read("app/services/index.tsx"), /myRequests|myBookings/)
  assert.match(read("app/(tabs)/index.tsx"), /ride\/pay-taxi/)
})

test("mobile reads and writes business data only through the shared backend (no local copies)", () => {
  for (const f of ["services/marketApi.ts", "services/foodApi.ts", "services/servicesApi.ts"]) {
    const src = read(f)
    assert.match(src, /apiRequest/)
    assert.doesNotMatch(src, /AsyncStorage|SecureStore|sqlite|MMKV/i, `${f} stores data locally`)
  }
  const market = read("services/marketApi.ts")
  assert.match(market, /'\/orders\/checkout'/)        // same endpoint the web checkout uses
  assert.match(market, /'\/orders\/mine'/)             // customer's own orders
  assert.match(market, /'\/market\/products'/)         // consumer catalogue from the shared DB
})
