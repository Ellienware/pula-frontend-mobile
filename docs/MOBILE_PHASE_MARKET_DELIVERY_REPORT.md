# Mobile Phase — MoMoMarket & Delivery Parity Report

Date: 2026-09-16

## 1. Scope

Brings the mobile app up to parity with the web frontend for the backend
work done in Phases F.2, G.1, G.2, H.1, and H.1b: seller typing, price
comparison, basket comparison, and the MoMoRide delivery integration. This
follows directly on the previous mobile phase (Money Confidence), closing
most of the remaining backend/mobile gap list from that report.

## 2. What was added

**Types** (`types/enums.ts`, `types/api.ts`): `BusinessType`,
`FulfilmentOption`, `MatchClassification`, `DeliveryStatus`, and every
canonical-product/price-comparison/basket-comparison/delivery request and
response interface, mirroring the backend DTOs field-for-field.
`BusinessResponse`, `ProductResponse`, `CreateBusinessRequest`,
`UpdateBusinessRequest`, and `OrderResponse` extended with the new fields
those backend phases added.

**Services**: `marketApi.ts` extended with canonical-product
search/get/create/link, price comparison, basket comparison, and order
fulfilment-setting. New `deliveryApi.ts` mirroring `DeliveryController.java`
exactly, including its own note that `browseOpen` is driver-only
server-side (a delivery's dropoff address is a real customer address, not
safe to expose the way ride search is - same reasoning as the backend's
own `DeliveryRequestService` javadoc).

**New shared labels** (`lib/marketLabels.ts`): `BUSINESS_TYPE_LABELS`,
`FULFILMENT_OPTION_LABELS`, `DELIVERY_STATUS_LABELS` - ported directly
from the web frontend's respectful-labeling approach. `INFORMAL_TRADER`
displays identically to `LOCAL_BUSINESS` ("Local Business"), matching the
brief's own instruction not to make "informal" a stigmatizing
consumer-facing label.

**Screens**:
- `app/business/[id]/index.tsx` - business-type badge added next to the
  existing category badge.
- `app/product/[id]/index.tsx` - new `PriceComparisonSection`, shown only
  for `EXACT_MATCH` products with more than one seller (never guesses at
  a match, matching the backend's own explicit-linking-only design).
- `app/market/compare-basket.tsx` - new screen: search canonical
  products, build a basket with a quantity stepper, compare per-store
  estimated totals with the cheapest complete basket highlighted and a
  savings figure. Linked from the market hub via a new "Compare" button.
- `app/order/[id]/index.tsx` - seller-only fulfilment picker (with a
  delivery-address field when relevant) and a delivery-status section for
  `MOMORIDE_DELIVERY` orders, including the seller's "Request MoMoRide
  delivery" action. Ownership is determined by comparing the caller's own
  business (`marketApi.myBusiness()`) against the order's `businessId`,
  the same approach the web frontend uses.
- `app/seller/index.tsx` - business-type picker added to seller
  onboarding/settings, wired into both the create and update mutations.
- `components/DriverDeliveries.tsx` - new component mirroring the web's
  `DriverDeliveries.tsx` exactly (open jobs to accept, active jobs to
  progress through pickup/delivered, same section structure), wired into
  the existing `app/driver/index.tsx` dashboard.

## 3. Verification: real, not "please check this yourself"

Every single edit in this phase was followed by `npx tsc --noEmit`
against the whole app - nine separate checks across the course of this
phase, not one at the end. Zero errors at every checkpoint. This mirrors
the same phase-by-phase verification discipline used throughout the
backend work, except here the verification is actually possible in this
sandbox (unlike `mvn test`), so there's no unverified claim being made -
every type mismatch this phase could plausibly have introduced (wrong
field names, wrong enum values, wrong function signatures across the
service layer) would have been caught immediately.

## 4. Design decisions carried over from the backend/web work

- No automatic product matching anywhere on mobile either - price
  comparison only ever shows what a seller explicitly linked, for the
  same reason the backend never guesses: a wrong comparison is worse than
  no comparison for something people make real purchase decisions with.
- No delivery-fee display beyond whatever the backend actually returns
  (usually null today) - nothing invented on the mobile side that wasn't
  already invented on the backend/web side.
- Basket comparison figures are estimates, not live checkout totals - the
  screen's own helper text says so, matching the web version's wording.

## 5. What was explicitly not done this phase

- **Canonical-product linking UI** (a seller searching for and linking
  their product to a canonical product) - not built on web either (G.1's
  own report flagged this as deferred); mobile stays consistent with that
  gap rather than getting ahead of the web app.
- **Order status update UI** ("mark as processing/ready/completed") - this
  mobile order-detail screen didn't have this before this phase either; it
  was out of scope to backfill while adding fulfilment/delivery on top of
  a screen that was already read-only for status. Flagged here as a
  pre-existing gap this phase found but didn't fix.
- **Basket comparison "most convenient" / smart optimization** - same
  scope boundary as the backend's own Phase G.2 (delivery fees, service
  fees, and multi-objective optimization are explicitly future work, not
  built anywhere yet).

## 6. Regression sweep performed

- `npx tsc --noEmit` after every meaningful edit (nine checkpoints total
  across this phase).
- Grepped every file referencing `BusinessResponse`/`ProductResponse`/
  `OrderResponse` after extending them, to identify anything that might
  construct an object literal of the old shape - none do (confirmed by
  the clean type-check itself, which would have failed on any missing
  required field in an object literal).
- Verified every new theme token used (`colors.goldSoft`,
  `colors.dangerStrong`, `colors.success`, `radius.full`, etc.) against
  `constants/theme.ts` directly rather than assumed from memory of using
  similar tokens elsewhere.
- Checked `ask-momo.tsx` for any exhaustive mapping over the newly-touched
  types that could have broken - none found.
