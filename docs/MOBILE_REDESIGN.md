# PULA mobile redesign: report

Scope: the Expo/React Native app only. No backend, database or web changes were made in this task. The backend `role` field and
the new client API calls referenced below come from the earlier, separately delivered gap-fix pass.

**Read this first: nothing here has been seen on a device or emulator.** Everything below was verified by type-checking, automated
tests and production bundling. Visual quality, real-device behaviour, screen-reader behaviour and font scaling are NOT verified.

## 1. Summary

- **Foundation.** Design tokens were corrected centrally (so every existing screen inherits the fixes), an in-repo icon set
  replaced emoji icons, and shared components (`ListRow`, `SectionHeader`, `Skeleton`, `StatusPill`, `OrderStatusBlocks`) were added.
- **Shell.** Five destinations: Home, Market, Ride, Savings, My PULA. `money` and `activity` stay as routes (every old link still
  works) but are no longer tabs.
- **Honest money.** Order, payment, refund and bulk statuses now go through one shared wording module: simulated money always
  reads "demo". `statusTone()` no longer paints PAID/SUCCESSFUL/REFUNDED as real success. Demo notices were added to the six
  money-bearing screens that lacked one.
- **Recovery.** Error boundary, not-found screen, offline banner (safe-area aware), permission-aware `ErrorState`, one-time
  "session ended" notice, write-aware network messages.
- **Accessibility.** 112 text inputs now have field-name labels, 142 pressables have roles, and tests keep it that way.
- **Dead link fixed.** `market/stock.tsx` pushed to a route that does not exist (`/seller/stock-catalogue`); now `/market/catalogue`.

## 2. Design tokens introduced or corrected (`constants/theme.ts`)

| Token | Change | Why (computed contrast) |
|---|---|---|
| `colors.goldStrong`, `successStrong`, new `textGreen` | `#1f7a1e` | text-safe green: 5.44:1 on white. Brand `#38BC37` is 2.50:1 and is now a **fill only** |
| new `onPrimary` | `#1f1f1e` | label on the green button: 6.61:1 (charcoal `#414140` was 4.10) |
| `colors.muted` / `muted2` | `#6b6b69` / `#767674` | 5.34:1 / 4.54:1 (were 4.30 / 2.44) |
| `colors.warning` | `#8a5a00` | 5.28:1 on warning-soft (was 3.28) |
| `Button` danger fill | `dangerStrong #c62828` | white label 5.62:1 (brand red was 3.68) |
| new `statusFamilies` | neutral / success / warning / danger / **simulated** / info | every fg/bg >= 4.5; simulated has a dashed border |
| new `touch`, `iconSize`, `lineHeight`, `elevation` | | 46pt minimum touch target |

Brand colours (`#414140`, `#FFFFFF`, `#38BC37`, `#F44336`) are unchanged and still used for fills and brand surfaces. The
accessible variants are additions that follow the "validate contrast" instruction (audit decision D1). Enforced by `tests/themeContrast.test.mjs`.

## 3. Reusable components added

`Icon` (40 stroke icons on `react-native-svg`, already a dependency, so **no new package**), `ListRow`, `SectionHeader`, `Skeleton` /
`SkeletonList` (honours reduce-motion), `StatusPill`, `OrderStatusBlocks`, `HeaderBackButton`, `ErrorBoundary`, `OfflineBanner`,
`RequireAdmin`. Pure logic (all unit-tested): `orderStatusView`, `statusLabels`, `refundLogic`, `errorView`, `workspaceEntry`,
`savingsFilter`, `notificationGroups`, `sessionNotice`, `planView`, `bulkCreateLogic`, `guideContent`, `networkMessages`.

## 4. Screen-by-screen matrix (audit screens 01-51, mobile)

Legend: **Done** = new or rebuilt and wired to real data. **Improved** = existing screen, changed. **Inherits** = existing
screen, working as before, picking up the new tokens, icons-where-listed and labels only. **Blocked** = needs backend/product work.

| # | Screen | Status | Notes |
|---|---|---|---|
| 01 | Welcome / onboarding | Done | `(auth)/welcome`, first-launch only, reopenable from Login and My PULA |
| 02 | Registration / verification | Improved / **Blocked** | labels, South African phone example; **no OTP/email verification API exists** |
| 03 | Home | Improved | real icons, bell with unread, "(demo)" wording, skeleton + error state |
| 04 | Market landing | Improved | Shop / Food / Wholesale / Services tiles, live cart count |
| 05 | Product detail | Inherits | |
| 06 | Cart | Inherits | existing demo notice and `expectedTotal` flow untouched |
| 07 | Checkout / payment result | Improved | order screen shows Payment, Order and Refund as separate blocks; orders list uses honest pills; post-checkout banner says the payment is a demo |
| 08 | Ride home | Improved | icons; receipts entry |
| 09 | Taxi payment / request | Inherits | confirm + attempt-key logic untouched |
| 10 | Ride receipt / history | Done | `ride/receipts` (receipts API + bookings, share) |
| 11 | Savings overview | Done | tiles for Circles, Stokvels, Save-to-Buy, PULA Future; filter; demo note |
| 12 | Personal goal detail | Partial | goals live inside circles; no separate personal-goal concept in the backend |
| 13 | Create / edit goal | Inherits | |
| 14 | Stokvel discovery | Inherits | reachable from Savings |
| 15 | Create stokvel | Inherits | |
| 16 | Stokvel detail | Improved | demo notice added; server's own funds notice kept |
| 17 | Save-to-Buy | Improved | demo notice added |
| 18 | Money Confidence | Improved | moved under My PULA with back header; icons |
| 19 | Budget / spending | Inherits | |
| 20 | ScamShield | Inherits | linked from Help |
| 21-26 | PULA Future (landing, goals, plan, Smart Allocation, Learn, Coach) | Improved | existing persistent "planning only" notice kept; Plan section added; retry made a real button |
| 27-28 | Wallet, transactions | Inherits | already honest (simulated banner, confirm, double-submit guard) |
| 29 | Refund status | Done | derived from orders, stock orders and collective purchases; **no refund-list endpoint** |
| 30 | Profile / settings / support | Done (limited) | My PULA hub; **no profile-edit API**; push shown as unavailable |
| 31 | Business workspace entry | Done | contextual row in My PULA (owner / branch staff / "start a business" / unavailable); rule unit-tested |
| 32-36 | Overview, branch selector, branch detail, inventory, orders | Inherits | server authorises; icons on the seller hub |
| 37 | Staff / permissions | Improved | branch-level (existing) + new Team overview. **No business-level staff model** |
| 38 | Suppliers / purchase requests | Partial / **Blocked** | stock ordering exists; **purchase-request approval needs a backend model** |
| 39-41 | Financial records, reports, settings | Inherits | |
| 42-47 | Wholesale: discovery, create, join, allocation, payment tracking, fulfilment | Improved | create flow added; allocation "Paid" now "Paid (demo)"; payment shown as a pill, separate from supplier order |
| 48 | Platform administration | Done (accounts only) | hub + users with confirm; shown only when the server reports role ADMIN. Finance/services/wallet consoles remain web-only |
| 49 | Notifications | Done | grouped by day, "New" text tag, back header, unread badge on My PULA |
| 50 | Help / support | Done | FAQ, scam tips; contact appears only if configured (`EXPO_PUBLIC_SUPPORT_EMAIL` / `_PHONE`); none invented |
| 51 | Global error / recovery | Done | boundary, 404, offline banner, permission-aware errors, session-ended notice |

**What "Inherits" means honestly:** about 25 secondary screens received the corrected colours, labelled inputs, roles and (on
tile screens) icons, but not an individual layout redesign. I did not claim a bespoke redesign for them.

## 5. API integrations

Added earlier (gap-fix pass): `bulkApi.create`, `receiptsApi.mine`, `adminApi` (users, suspend, reactivate), `role` on the user type.
Used by this pass without change: `notificationApi.unreadCount`, `branchApi.myAssignments`, `marketApi.myBusiness`, `marketApi.cart`.
**No new endpoints were invented.** Admin entry depends on the backend returning `role`; if that change is not deployed the admin
row stays hidden (the safe default).

## 6. Tests and checks actually run (final tree)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | pass |
| `node --test tests/*.test.mjs` | **143 / 143 pass**, 0 fail, 0 skipped (74 existing + 69 new) |
| `npx expo export --platform android --platform ios` | pass (Android 4.2 MB, iOS 3.9 MB Hermes bundles) |

New test files: `themeContrast`, `navigation` (five-tab table, no undeclared tab, **every literal navigation target resolves to a real
route**), `accessibility` (labels, roles, no emoji icons, no example-text labels), `orderStatusView`, `errorView`,
`workspaceEntry`, `savingsFilter`, `notificationGroups`, `sessionNotice`.
**Not run:** any device/emulator, screen reader, font-scale test, ESLint (none configured), component-render tests (no renderer
installed; adding one needs approval), backend tests.

## 7. Known gaps, blocked features and backend work required

- **Unverified visually:** layouts, spacing, truncation on small screens, dark mode (the app is light-only), tablets.
- **Not implemented:** offline data cache / low-data mode (only the offline banner), font-scaling verification, localisation (English only).
- **Backend / product needed:** registration verification; business-level staff and purchase-request approval; a refund list endpoint;
  a profile-edit endpoint; push notifications; a machine-readable "simulated" flag on money DTOs (statuses are relabelled client-side).
- **Existing limitations kept:** the server still decides pricing, minimums and permissions; hiding a button is never authorisation.
- **Carried over from the audit (not part of this task):** the Critical backend finding R-01 (default dev profile with committed secrets).
- Money Confidence still shows Wallet and PULA Future tiles that also exist in My PULA (kept so the old entry still makes sense).

## 8. Run it

```
cd mobile
cp .env.example .env        # set EXPO_PUBLIC_API_URL to your backend (never commit real values; .env.example is a template with placeholders only)
npm ci
npx expo start              # Expo Go works for most screens; camera/speech features need a dev build
npx tsc --noEmit            # type-check
node --test tests/*.test.mjs
npx expo export --platform android   # production bundle check
```
