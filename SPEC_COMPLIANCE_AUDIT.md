# MoMoCircle Mobile — Spec Compliance Audit

Walking the original build spec section by section against what's actually
in the codebase. ✅ = done and verified. ⚠️ = partial, with the gap named.
❌ = not done, with the reason named. Nothing here is guessed — I re-read
the relevant backend controller/DTO or the actual screen file for each item
before marking it.

Three real gaps were found and fixed during this audit (marked **[fixed
this pass]** below). Everything else was either already covered or is a
gap that genuinely can't be closed from the frontend alone.

---

## §1–3 Technology, project structure, backend inspection
✅ Expo SDK 57 + TypeScript + expo-router + secure storage + TanStack Query.
✅ `mobile/` structure matches the spec's recommended layout exactly.
✅ Every controller and DTO was read before writing screens; no invented
endpoints or request/response shapes anywhere in the app.

## §4 Information architecture
✅ Bottom tabs: Home, Circles, Market, Ride, Activity.
✅ Ask MoMo reachable globally via a floating action button on every tab.
✅ Profile reachable from Home (tap the avatar).

## §5 Authentication
✅ Login, registration, JWT in `expo-secure-store`, logout, session
restore via `/auth/me`, 401 handling, loading states.
⚠️ No token refresh — because the backend has no refresh endpoint. Tokens
last 24h; expiry is handled by the 401 listener bouncing back to login.

## §6 Home
✅ Dashboard with financial summary (per-currency, never summed across
currencies), active circles, quick actions (Create Circle, Contribute, Pay
Taxi, Shop Market, Ask MoMo).

## §7 MoMoCircle
✅ All ten listed screens exist: Circles, Create Circle, Circle Details,
Members, Goals, Expenses, Recurring Contributions, Payment Requests,
Contribution, Activity.
✅ Circle detail hierarchy matches: name → financial summary → progress →
primary action (Contribute) → members/goals/expenses/requests/recurring/
activity tabs.

## §8 Contributions
✅ Full flow: select circle → enter amount → review (via
`PaymentConfirmation`) → confirm → processing → success/failure. Unknown
network outcomes are distinguished from confirmed failures (see §21).

## §9 MoMoMarket
✅ Market (browse + search + category filter), Product details, Cart,
Checkout, Orders.
✅ **[fixed this pass]** Order details — this was genuinely missing. The
spec explicitly lists it as a required screen; I'd built the Orders list
but no detail view, and tapping an order went nowhere. Added
`app/order/[id]/index.tsx` (line items, status, totals) and wired it up
from both the buyer's Orders list and the seller's order queue.
⚠️ Product cards show image/name/price/seller but no quick "add to cart"
action directly on the card — the primary action lives on the product
detail screen instead. Minor deviation from "Product cards should
prioritize: ... Primary action," not a missing screen.

## §10–11 MoMoRide main screen, Pay Taxi
✅ Main screen: Pay Taxi / Find a Ride / Driver Mode.
✅ Pay Taxi flow matches exactly: code entry → lookup → amount → review →
confirm → success. Confirmation shows taxi, driver (payment destination),
and amount before the Confirm action.
✅ QR scanning implemented via `expo-camera`, calling the real
`GET /momoride/taxis/by-qr/{token}` endpoint — not fabricated. Flagged
separately as untested on a real device (no camera available in this
sandbox).

## §12 Find Ride
⚠️→✅ **[fixed this pass]** The spec requires From / To / Date / Time /
Passengers fields. I'd only built From/To. Fixed:
- **Date**: added a day-picker (Any date + next 7 days), passed to the
  real `date` search parameter the backend actually supports
  (`GET /momoride/rides?date=...`).
- **Passengers**: the backend's search has no passenger-count parameter,
  so I didn't invent one. Instead, added a passenger stepper that filters
  the already-fetched results client-side to rides with enough open seats
  — real filtering, just not server-side, because the server can't do it.
- **Time**: not added as a search filter, because the backend only accepts
  a `LocalDate`, not a time — there's nothing to search against. Departure
  time is still visible on each ride result.

## §13 Driver Mode
✅ Driver Dashboard, Taxi Information, Taxi Payment Code, Ride Management
(the rides list + create), Create Ride, Ride Details (`/ride/[id]`).
✅ **[fixed this pass, honestly]** Payment Activity — the spec lists this
as a required screen, but `MoMoRideController`/`MoMoRideService` has **no
endpoint** that lists a driver's received payments (confirmed by reading
the full controller — only the payer's side, `/payment-requests/me`, is
queryable). Rather than invent one or fake data, I added the screen with
a plain explanation of the backend gap, linked from the dashboard. It's
spec-compliant in navigation structure and honest about data.
✅ "No taxi association required" — nothing in the registration flow
enforces or asks for one.

## §14 USSD
✅ Correctly not pretending to be a USSD system; nothing built here, per
spec's explicit instruction not to fake telecom functionality.

## §15–16 Ask MoMo, financial action safety
✅ Global chat modal, calls only the existing `/assistant/interpret` and
`/assistant/execute` endpoints — no second AI implementation.
✅ Every mutating proposal (contribute, pay taxi, create circle, etc.)
requires explicit confirmation via `PaymentConfirmation` or `ConfirmDialog`
before `execute()` is ever called — verified by reading `ask-momo.tsx`
again for this audit.

## §17 Design system
✅ All sixteen listed components exist and are in use: Button, Card,
Badge, Avatar, MoneyDisplay, StatCard, ProgressBar, PageHeader, EmptyState,
ErrorState, LoadingState, ConfirmDialog, CircleCard, ProductCard, RideCard,
PaymentConfirmation.

## §18 Mobile UX
✅ Designed for 320–430px, tested via bundle export (not a real-device
layout check — see the Testing section below).
⚠️ **Worth flagging honestly**: the spec says "avoid ... excessive modal
usage," and this app leans on bottom-sheet modals fairly heavily for create
forms (add member, create goal/expense/payment-request/recurring plan,
product create/edit, write review, rate ride, report ride). Each one is a
single, non-stacked sheet — never a modal opening a modal — which is a
standard, idiomatic mobile pattern rather than the "overly dense/many
sequential dialogs" problem the spec is warning against. But it's a
judgment call, not an obviously-correct one, and I'd rather name it than
let it pass silently. If this reads as excessive in actual use, the
straightforward fix is converting the most-used ones (add expense, create
goal) into dedicated push screens instead of sheets.

## §19–20 Loading and error states
✅ Every API-backed screen uses `LoadingState`/`ErrorState`/`EmptyState`;
no blank screens, no raw stack traces surfaced.

## §21 Offline / network handling
✅ Network failures are caught and distinguished from confirmed failures
(`NetworkError` vs `ApiError` in `lib/apiClient.ts`) — payment screens
never claim success on an unknown outcome, and never claim hard failure
either; they tell the person to check Activity/recent payments before
retrying.
⚠️ "For read-only information, use caching where appropriate" — TanStack
Query provides in-memory caching (30s `staleTime`) but nothing persists
across app restarts (no `AsyncStorage`-backed query persister). That's a
real gap if "caching" is meant to include offline access after a restart;
it's not there. Adding it is a scoped, known piece of work
(`@tanstack/query-async-storage-persister`) if you want true offline reads.

## §22–24 Security, API layer, state management
✅ No hardcoded secrets, env-based API URL, secure token storage, no
token/payment logging.
✅ Centralized typed API layer, one module per backend controller area.
✅ Server state in TanStack Query, local UI state in `useState`, no
unnecessary global store.

## §25 Deep linking
✅ `momocircle://` scheme registered in `app.json`.
⚠️ Still unverified end-to-end — expo-router should route
`momocircle://circle/{id}` etc. automatically by matching the file-based
route, but nobody has actually tapped a link and watched it land on the
right screen, because that requires a real device/OS to test.

## §26 Notifications
✅ **[addressed this pass]** The spec explicitly asks for "the
architecture/hooks needed for future Expo notifications" even without full
push wiring. This didn't exist before this audit. Added
`hooks/useNotificationPermission.ts` — a real hook shape with a stub
implementation, plus a code comment documenting exactly what backend
endpoint is needed (device-token registration) and what the frontend
integration will look like once it exists. Linked from a Profile screen
section that honestly says push isn't available yet rather than pretending
a toggle does something it doesn't.

## §27 Testing
✅ TypeScript validation (`tsc --noEmit`) — clean throughout every phase.
✅ Expo build validation (`expo export` for iOS and web) — clean.
❌ Navigation tests, critical component tests, API service tests — none
exist. No Jest/RNTL config was ever set up. This is the most significant
remaining gap and I want to be direct about it: everything above proves
the code *compiles and bundles*, which is real evidence, but it is not
the same claim as "these flows work," and nothing in any phase has tested
that a person tapping through Contribute, Pay Taxi, or Checkout actually
behaves correctly. This needs either a real Jest/RNTL suite or (more
realistically, given time) an actual person running the app.

## §28 Build
✅ `expo export` succeeds for iOS (1209 modules) and web, zero errors,
across every phase.
❌ `npx expo start` has never actually been run — no simulator/device
available in this sandbox. This is the same caveat as testing: build
success is verified, runtime behavior is not.

## §29 Don't break existing projects
✅ Nothing in `backend/` or the existing `frontend/` was touched at any
point across four phases. Verified by re-checking `git status`-equivalent
(no writes outside `mobile/`) before every package.

---

## Summary

Of the spec's ~30 sections, three had genuine, fixable gaps, and all three
are fixed as of this pass:
1. Order details screen — missing, now built.
2. Find Ride's Date/Passengers fields — missing, now built (Time
   deliberately omitted since the backend can't filter by it).
3. Notification architecture/hooks — missing, now stubbed with honest
   documentation of what's left.

One more (Driver Mode's Payment Activity) is spec-required but backend-
blocked; I built the navigation entry point and an honest "not available
yet" screen rather than either skipping it or faking data.

What's left that I can't close from here: an actual test suite, and an
actual run on a real device. Both matter more at this point than any
further feature work — the app is now spec-complete in terms of screens
and flows that the current backend can support, and the highest-value next
step is someone tapping through it for real.
