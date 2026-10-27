# MoMoCircle Mobile (Expo / React Native)

A dedicated mobile client for MoMoCircle, consuming the existing Spring Boot
backend. This does **not** replace the web frontend or touch the backend —
it's a new, separate frontend under `mobile/`.

## Setup

```bash
cd mobile
npm install
cp .env.example .env
# edit .env — set EXPO_PUBLIC_API_URL to your backend's LAN IP, e.g.
# EXPO_PUBLIC_API_URL=http://192.168.1.20:8080
npx expo start
```

Then scan the QR code with Expo Go, or press `i` / `a` for a simulator/emulator.

Make sure your Spring Boot backend is actually running and reachable from
your phone/emulator's network before testing — this app has no mock data
and every screen calls the real API.

## Architecture

```
mobile/
├── app/                  # expo-router screens (file-based routing)
│   ├── (auth)/            # login, register
│   ├── (tabs)/             # Home, Circles, Market, Ride, Activity + Profile/Create/Cart/Orders
│   ├── circle/[id]/        # circle detail (6 tabs) + contribute flow
│   ├── product/[id]/       # product detail + reviews
│   ├── ride/                # pay-taxi (code + QR), find, [id] (detail/booking/rating/report)
│   ├── driver/              # driver mode + ride creation with real day/time picker
│   ├── seller/               # seller hub, products, orders queue
│   └── ask-momo.tsx        # global AI assistant modal
├── components/            # design-system components (Button, Card, ConfirmDialog,
│                           # CircleForms, QrScanModal, DepartureTimePicker, ...)
├── constants/theme.ts     # colors/spacing/type ported from the web app's index.css
├── hooks/useAuth.tsx       # session state, secure token storage, 401 handling
├── lib/                    # apiClient (fetch wrapper), tokenStorage (SecureStore), config
├── services/                # one typed module per backend controller area
└── types/                   # enums.ts + api.ts mirror the backend DTOs exactly
```

### State management
Server state → TanStack Query (`useQuery`/`useMutation`), one query key per
resource. Local UI state → plain `useState`. No global client-state store —
nothing in this app needs one yet.

### Authentication
JWT stored via `expo-secure-store` (Keychain/Keystore-backed), never
AsyncStorage. On cold start, a stored token is verified against `/auth/me`
rather than trusted blindly, since tokens last 24h with no refresh endpoint
on the backend. Any `401` response from any screen clears the session and
routes back to login.

### Financial action safety
Every mutating money endpoint (contribute, pay taxi, checkout, book a ride,
fulfil a payment request) is gated behind `components/ConfirmDialog.tsx`'s
`PaymentConfirmation` — it shows the destination and exact amount, and the
backend call only fires after an explicit tap. The AI assistant (Ask MoMo)
proposes actions but never executes one itself; execution requires the same
confirmation UI, driven by `ProposedAction.requiresConfirmation` from the
backend.

`lib/apiClient.ts` distinguishes a confirmed failure (`ApiError`, e.g. HTTP
400/500) from an unconfirmed outcome (`NetworkError`, e.g. dropped
connection/timeout). Payment screens never say "failed" for the latter —
they tell the person to check Activity/recent payments before retrying, so
a flaky connection can't cause a double-charge.

## What's implemented

- **Auth**: register, login, logout, session restore, 401 handling
- **MoMoCircle**: list/create circles, circle detail (financial summary,
  progress, members, goals, expenses, payment requests, recurring
  contributions, activity — six tabs), full contribute flow, add member,
  create goal, create expense (with per-member split selection), create/pay
  payment requests, create/pause/resume/cancel recurring plans and mark dues
  paid
- **MoMoMarket**: browse/search/category filter, product detail with
  reviews (view + write, gated to a verified completed purchase), cart
  (grouped per seller, since the backend's checkout is scoped to one
  business per order) with an idempotency key on checkout so a dropped
  connection can be safely retried, order history, and order detail (line
  items, status, totals)
- **MoMoMarket seller side**: create/edit a business (with active/inactive
  toggle), manage products (create/edit/archive), incoming-orders queue that
  advances status only through the backend's actual valid transitions
  (PAID → PROCESSING → READY → COMPLETED), and a dashboard (total/today/
  week/month sales, order counts by status, top products)
- **Reviews**: both product-level and business-level, view + write, gated
  to a verified completed order (matching the backend's requirement that
  every review cites a real `orderId`). Business detail is reachable by
  tapping "Sold by X" on any product.
- **MoMoRide**: Pay Taxi (code entry **or QR scan** → amount → confirm →
  success/unknown handling), Find a Ride (From/To/**Date**/**Passengers** —
  Date filters the real backend search parameter, Passengers filters
  client-side since the backend has no passenger-count parameter), ride
  rating and safety-report submission, Driver Mode (register, dashboard,
  create a ride with a real day+time picker, and a Payment Activity screen
  that honestly explains the backend has no endpoint to list a driver's
  received payments yet, instead of faking data)
- **Notifications architecture**: no real push notifications (needs a
  backend device-token endpoint that doesn't exist), but a documented hook
  stub (`hooks/useNotificationPermission.ts`) exists per the spec's
  explicit request for "the architecture/hooks needed for future Expo
  notifications," linked from an honest Profile section
- **Ask MoMo**: global chat modal, calls the existing `/assistant/interpret`
  and `/assistant/execute` endpoints only — no second AI implementation —
  and routes every mutating proposal through the same confirmation
  components used elsewhere
- **Activity tab**: the backend's cross-app Notification feed (payments,
  orders, invitations). Per-circle activity lives on the circle detail
  screen instead — there's no backend endpoint that aggregates activity
  across circles, so this tab doesn't pretend to be that.

## Known gaps / remaining work

See `SPEC_COMPLIANCE_AUDIT.md` in the repo root for a full section-by-section
walkthrough of the original spec. Short version of what's still open:

- **Push notifications** — architecture/hooks exist
  (`hooks/useNotificationPermission.ts`), but real push isn't wired up: it
  needs a backend device-token endpoint that doesn't currently exist.
- **Persisted/offline caching** — TanStack Query caches in memory
  (`staleTime: 30s`) but nothing survives an app restart. True offline reads
  would need a persister (e.g. `@tanstack/query-async-storage-persister`).
- **Deep linking** — the `momocircle://` scheme is registered in `app.json`
  but hasn't been tested end-to-end on a real device.
- **Automated tests** — none written yet (no Jest/RNTL config). TypeScript
  compiles clean and the Metro bundle graph was verified for both iOS and
  web (see Build below), but that's not a substitute for real tests.
- **No businesses browse screen** — you can only reach a business's detail
  page by tapping through from one of its products; there's no standalone
  "browse businesses" list. `marketApi.businesses()` already supports it,
  just no screen consumes it yet.
- **Modal density** — create/edit flows lean on bottom-sheet modals fairly
  heavily (add member, create goal/expense/payment-request/recurring plan,
  product create/edit, reviews, ratings, reports). Each is a single
  non-stacked sheet, which is a standard mobile pattern, but the spec did
  ask to avoid "excessive modal usage" — flagging this as a judgment call
  rather than claiming it's obviously fine.
- **QR scanning** uses `expo-camera`'s barcode scanner and calls the real
  `GET /momoride/taxis/by-qr/{token}` endpoint with whatever the camera
  reads — this was **not tested on a real device or simulator** (none
  available in this environment), only verified to compile and bundle. The
  camera permission plugin is configured in `app.json`; confirm the
  permission prompt and scan flow actually work before relying on it for a
  demo.

## Build verification actually performed

- `npx tsc --noEmit` — passes clean, zero errors.
- `npx expo export --platform ios` — bundled successfully, 1209 modules, no
  errors (1194 in F1, 1207 in F2, 1209 now).
- `npx expo export --platform web` — bundled successfully, no errors.
- `npx expo-doctor` — 19/21 checks pass; the 2 failures are network calls to
  Expo's schema-validation and package-directory services, which this build
  environment's egress allowlist blocks (unrelated to the project itself).
- **Not performed**: an actual `npx expo start` + live run on a simulator,
  physical device, or Expo Go — this sandbox has no device/simulator
  available. This matters more than usual for this phase specifically,
  because QR scanning and the camera permission flow can only really be
  verified on a real device. The bundler-graph checks above are real
  evidence the app builds, but they are not the same as watching it run.
