# Mobile Phase — Money Confidence Report

Date: 2026-09-16

## 1. Scope

Brings the mobile (Expo) app up to parity with the backend's Money
Confidence domain (backend Phases I.1-I.4) and AI assistant intents
(backend Phase J.1) — the single biggest capability gap between the
backend and mobile, since none of Money Confidence existed on mobile at
all before this pass. Explicitly out of scope: MoMoMarket updates (seller
type, price/basket comparison) and MoMoRide delivery status — both remain
web-only for now, flagged as follow-ups.

## 2. Important finding: most of this already existed, silently

Before writing anything, a file search turned up that `services/moneyApi.ts`
and all five Money screens (`app/(tabs)/money/index.tsx`,
`app/money/budget.tsx`, `app/money/afford.tsx`, `app/money/credit.tsx`,
`app/money/scam.tsx`) — along with the Money tab already being registered
in `app/(tabs)/_layout.tsx` — were **already present and substantially
complete**. These must have been created by earlier tool calls in this
same session that reported failure to the assistant but actually
succeeded, so their existence was unknown when this phase began.

Given that, this phase's actual work was: **audit everything that already
existed against the real backend contracts and the rest of the mobile
app's conventions, fix what didn't line up, and fill the genuine gaps** —
not a from-scratch build.

## 3. A real bug found during the audit

`services/moneyApi.ts` exposed a `profile()` method; while writing the
type layer this phase, that method was renamed to `getProfile()` for
naming consistency with `getBudget()` — which immediately broke
`app/money/budget.tsx`'s only reference to it
(`queryFn: moneyApi.profile`), since that call site was never touched to
match. This would have been a straightforward runtime crash the first
time a user opened the Income & Budget screen (react-query calling
`undefined` as a query function). Found by grepping every `moneyApi.`
call site across the whole app after the rename — the same "grep every
usage before trusting a rename" discipline used throughout the backend
work — not by any test, since none exist for this app.

## 4. Verification: this app CAN be type-checked in this sandbox

Unlike the backend (no Maven Central access), `npm install` and
`npx tsc --noEmit` both work here. Ran a full type-check across the
**entire** mobile app (not just files touched this phase) after every
change:
- Before any edits: baseline check not run (the pre-existing Money files'
  correctness was unknown going in).
- After fixing the `moneyApi.profile` → `getProfile()` mismatch: **zero
  errors, whole app.**
- After adding the Home dashboard Money Snapshot (§6): **zero errors,
  whole app, re-confirmed.**

This is materially stronger verification than most of the backend phases
in this project got, and it's worth being explicit about that difference
rather than hedging identically for both.

## 5. What was added this phase (genuinely new work)

- `types/enums.ts` / `types/api.ts`: `IncomeType`, `AffordabilityResult`,
  `ScamRiskLevel`, and every Money Confidence/ScamShield request/response
  interface, mirroring the backend's `MoneyDtos.java`/`ScamShieldDtos.java`
  field-for-field.
- `AssistantActionType` extended with the 8 intents added in backend
  Phase J.1 (`CREATE_BUDGET`, `CHECK_AFFORDABILITY`,
  `PLAN_IRREGULAR_INCOME`, `CHECK_SCAM`, `EXPLAIN_CREDIT`,
  `COMPARE_PRODUCTS`, `COMPARE_BASKET`, `ANALYZE_SPENDING`) — without this,
  Ask MoMo on mobile would still technically function for these (the
  formatting helpers already fall back gracefully to the backend's own
  `summary` text for unlisted intents), but would show less polished
  parameter labels than every other intent gets.
- `lib/proposalFormatting.ts`: friendly `TITLES`/`LABELS` entries for the
  same 8 intents, plus `principal` added to `AMOUNT_KEYS` so a proposed
  `EXPLAIN_CREDIT` action highlights the loan amount as its headline
  figure the same way `CONTRIBUTE` highlights its amount.
- **Home dashboard Money Snapshot** (brief §23) — a card showing the
  user's budget total and average weekly income, shown only once real
  data exists for either (never a fabricated placeholder, matching the
  brief's own instruction), linking through to the Money tab. This closes
  the one piece of brief §23 that wasn't covered by the pre-existing Money
  tab work.

## 6. What was audited and confirmed correct (no changes needed)

- All five pre-existing Money screens' component/prop usage
  (`Card`, `Button`, `MoneyDisplay`, theme color tokens like
  `colors.warningSoft`/`colors.dangerStrong`/`colors.tealSoft`) checked
  against their actual definitions rather than assumed.
- `ask-momo.tsx` has no exhaustive switch over `AssistantActionType` that
  the new enum values could have broken (only a single equality check
  against `'SEARCH_MARKET'`) — confirmed by reading it, not assumed from
  the type system alone.
- Every `Partial<Record<AssistantActionType, ...>>` mapping in
  `proposalFormatting.ts` correctly tolerates new enum values without a
  compile error (that's what `Partial` is for) — confirmed this is the
  only file with such a mapping via a full-tree grep for
  `AssistantActionType`.

## 7. What was explicitly not done this phase

- No MoMoMarket mobile updates — business type badges, price comparison,
  basket comparison. The web frontend has all of this (Phases F.2, G.1,
  G.2); mobile still doesn't.
- No MoMoRide delivery status on mobile order screens (backend Phase
  H.1/H.1b) — mobile order screens are unaware fulfilment/delivery exist.
- No driver-facing delivery UI on mobile (web also doesn't have this yet
  either — see backend Phase H.1's own report).
- No income-entry-specific AI intent (same gap noted in the backend's
  Phase J.1 report) — logging a specific income amount via Ask MoMo isn't
  possible yet on either platform.

## 8. Verification performed

- `npm install` — succeeded (peer-dependency warnings only, no errors).
- `npx tsc --noEmit` — zero errors across the whole app, run twice (after
  the bug fix, and again after the Home snapshot addition).
- No test suite exists for this app (confirmed via search — matches the
  pre-existing `IMPLEMENTATION_REPORT.md`'s own §18 note that this was
  already true before this phase).
- Not run: the app itself on a device/simulator — this sandbox has no
  Expo runtime. Screens are type-correct and structurally consistent with
  the rest of the app, but have not been visually verified.
