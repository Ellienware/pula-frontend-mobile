# MoMoCircle Mobile — South African Super-App Polish: Implementation Report

Per §32. Nothing below is claimed unless it actually works in the code as
written and compiled — see IMPLEMENTATION_PLAN.md for the pre-work audit
that this was built from.

## 1. Files changed

`constants/theme.ts`, `components/Button.tsx`, `app/(auth)/login.tsx`,
`app/ask-momo.tsx` (rewritten), `app/(tabs)/index.tsx`,
`app/(tabs)/market/index.tsx`, `app/(tabs)/circles/create.tsx`,
`app/circle/[id]/index.tsx` (contrast fix only), `app/driver/index.tsx`,
`app/ride/pay-taxi.tsx`, `components/DepartureTimePicker.tsx`,
`components/CircleForms.tsx`, `components/QrScanModal.tsx` (audited, no
change needed), `types/api.ts`, `lib/config.ts`, `package.json`, `app.json`.

## 2. New components created

- `components/ProposalCard.tsx` — inline AI action card (title, parameter
  lines, headline amount, Cancel/Confirm), matching the spec's card
  mockups directly in the conversation rather than a separate modal.
- `hooks/useAskMomoImage.ts` — camera/gallery picker, resize/compress,
  base64 encode.
- `hooks/useAskMomoVoice.ts` — recording + on-device transcription with
  full failure-mode handling.
- `lib/proposalFormatting.ts` — parameter-key-to-label mapping and
  headline-amount extraction, built from `AssistantService`'s actual
  system-prompt schema (not guessed).

## 3. Navigation changes

None structural — Ask MoMo remains a modal route reachable from every tab
via the existing FAB. No new screens were added to the route tree in this
pass (all changes were to existing screens/components).

## 4. UI/UX improvements

- Original yellow/black/charcoal-gray design system (see §4 currency… no,
  see design section below).
- Time-of-day greeting on Home ("Good morning/afternoon/evening" —
  genuinely computed from device time, not a fixed string).
- Recent activity section added to Home (was missing entirely — spec
  explicitly asks for it), using the real notification feed.
- Unread-notification bell with a real badge count on Home, linking to
  Activity.
- Ask MoMo proposal cards render inline in the conversation instead of a
  bare "tap to open a modal" button.

## 5. ZAR currency implementation

- Fixed a real bug: `CurrencyConfigResponse.supported` didn't match the
  backend's actual field, `supportedCurrencies` — this was silently
  broken (always `undefined`) before this pass.
- Removed all three hardcoded `'XAF'` literals (`pay-taxi.tsx` ×2,
  `driver/index.tsx` ×1), replaced with a documented `FALLBACK_CURRENCY`
  constant (`ZAR`) used only if the live `/api/config/currency` call
  hasn't resolved yet.
- `MoneyDisplay`/`formatMoney` already used `Intl.NumberFormat` keyed off
  whatever currency code the backend returns — this was already the
  "centralized formatter, no hardcoded R" architecture the spec wants, so
  no rework was needed there.
- **Backend gap, not a mobile gap**: `application.yml` on the backend
  currently defaults to `DEFAULT_CURRENCY=XAF`,
  `SUPPORTED_CURRENCIES=XAF,GHS,UGX` — ZAR is not in that list. The mobile
  app will correctly display ZAR the moment the backend's env vars are set
  to `DEFAULT_CURRENCY=ZAR`; this cannot be fixed by editing mobile code,
  since the backend is the authoritative source of currency rules (per the
  spec's own §3). This needs a backend deployment change.

## 6. Ask MoMo — text implementation

Unchanged in mechanism (already used the real `/assistant/interpret` and
`/assistant/execute` endpoints), but the display layer changed
significantly: proposals now render as `ProposalCard` inline, and
`SEARCH_MARKET` responses (previously not handled at all client-side) now
auto-run a real marketplace search and show inline results — this is a
real, previously-missing piece of the backend's own documented contract
(`AssistantService`'s comments explicitly say the frontend should re-run
this itself).

## 7. Ask MoMo — image implementation

`expo-image-picker` (camera + gallery) → `expo-image-manipulator` (resize
to 1600px max dimension, JPEG compress at 0.7 quality) → base64 data URL →
sent via the existing `AssistantRequest.imageDataUrl` field, which the
backend already validates and processes (`AssistantService.validateImageDataUrl`,
confirmed by reading the backend). No backend gap here — this was a
frontend-only feature to add. Preview, remove, and replace are all
implemented; a processing state shows while the image is being resized.

## 8. Ask MoMo — voice implementation

Recording: `expo-audio` (`useAudioRecorder` + `useAudioRecorderState`),
fully Expo Go-compatible. Transcription: `expo-speech-recognition`
(on-device, since **the backend has no audio/speech endpoint at all** —
confirmed by a full-codebase grep before writing any code). Once
transcribed, the text populates the message composer directly (the
"[Edit] [Send]" step from the spec — the text input is the edit surface).

**This needed a real fix mid-implementation**: my first pass statically
imported `expo-speech-recognition`, which calls
`requireNativeModule("ExpoSpeechRecognition")` at module-evaluation time —
this throws synchronously if the native module isn't linked, which would
have crashed the entire Ask MoMo screen in plain Expo Go instead of
degrading gracefully. Fixed by switching to a guarded `require()` inside a
try/catch, with every downstream call site (including the `useSpeechRecognitionEvent`
hook itself) falling back to safe no-ops when the module isn't available.

**Important limitation, stated plainly**: `expo-speech-recognition` ships a
native config plugin, so it requires a custom development build
(`npx expo prebuild` + `expo run:android`/EAS Build) — it cannot run
inside the stock Expo Go app from the store. This is a direct conflict
between spec §13 (voice input) and spec §24 (prioritize Expo Go) — there is
no Expo-ecosystem package that does on-device speech-to-text and also runs
in stock Expo Go, because Expo Go only bundles Expo's own first-party
native modules. In plain Expo Go, tapping the mic button shows "Voice
input needs a version of the app built with voice support. Please type
your message instead." rather than crashing or pretending to work. In a
custom dev build, it should work for real — but this has **not been
tested on an actual device**, since none is available in this environment,
and the npm package's highest published version (2.1.5 latest tag /
56.0.1 SDK-versioned tag — I used 2.1.5) is what's available; there's no
guarantee of a perfect match against SDK 57 beyond its `expo: '*'` peer
dependency declaration.

## 9. Multimodal AI implementation

Text+image: both fields are populated together in one `interpret()` call
when an image is attached alongside typed text. Voice+image: recording a
voice note doesn't clear an already-attached image, so both can combine
before sending — the transcript fills the text field, the image stays
attached, and Send fires both together. All paths converge on the same
`AssistantRequest` and the same `ProposalCard`/execute() flow — there is
no separate execution path for voice or image, per the spec's explicit
requirement.

## 10. MoMoCircle changes

Only the color-contrast fix from the theme reskin (chip/checkbox text
colors). No functional changes — MoMoCircle was already spec-complete from
the prior audit pass.

## 11. MoMoMarket changes

Category-chip contrast fix, plus the SEARCH_MARKET-via-Ask-MoMo wiring
described above (technically a Market-adjacent change, since it calls
`marketApi.products()`).

## 12. MoMoRide changes

Removed the hardcoded XAF fallback in Pay Taxi and driver ride creation;
both now use the live currency config with a ZAR-labeled fallback constant
instead.

## 13. Authentication changes

None — already used secure storage, session restore, and 401 handling
correctly from the prior pass; nothing needed changing here.

## 14. API changes

Fixed the `CurrencyConfigResponse` field-name bug (see §5). No other
service-layer contract changes.

## 15. Dependencies added/changed

- `expo-image-picker@57.0.13`, `expo-image-manipulator@57.0.13`,
  `expo-audio@57.0.4`, `expo-asset@57.0.14` — all exact SDK-57-matched
  versions, verified against the real npm version list (one stale `latest`
  tag was caught and corrected during installation).
- `expo-speech-recognition@2.1.5` — see the limitation noted in §8.
- **Fixed, not forced**: `react-dom` was pinned `^19.2.8` against
  `react@19.2.3` in `package.json` (a leftover from an earlier phase's
  web-bundle-testing setup), which broke `npm install` without
  `--legacy-peer-deps`. Fixed by pinning `react-dom` to `19.2.3` to match
  `react` exactly — a real version-mismatch fix, not a suppressed warning.
  No `--force` or `--legacy-peer-deps` was used anywhere in this pass.

## 16. Tests performed

- `npx tsc --noEmit` — clean throughout, including after every individual
  change (not just at the end).
- `npx expo export --platform ios` — 1240 modules bundled, 0 errors.
- `npx expo export --platform web` — 952 modules bundled, 0 errors.
- `npx expo-doctor` — 19/21 checks pass. Caught and fixed one real issue
  along the way (`expo-audio` needs `expo-asset` as a direct peer
  dependency — was missing, now added). The 2 remaining failures are this
  sandbox's network egress blocking Expo's external schema-validation and
  package-directory services, unrelated to the project.
- Final §31 sweep: zero hits for `XAF`/`FCFA`/`CFA`, zero hits for
  `mock`/`TODO`/`FIXME` in source; `localhost` hits are all inside
  `lib/config.ts`'s documented dev-only fallback, never a hardcoded
  production path.

## 17. Test results

All of the above passed. **Not performed, and this matters more than
anything else in this report**: no live run on a simulator, physical
device, or Expo Go — none is available in this sandbox. Every claim above
is "compiles and bundles correctly," which is real evidence, but it is not
the same claim as "a person tapped through Ask MoMo's voice/image flow and
it worked." The spec's own §29 testing checklist (auth, contributions,
checkout, taxi payment, Ask MoMo text/image/voice, proposal confirmation,
network failure, permission denial, etc.) has not been executed by a human
against a running app at any point in this project.

## 18. Remaining issues

- Voice input requires a custom development build; doesn't function in
  stock Expo Go (see §8 for the full explanation — this is a real
  constraint of the Expo ecosystem, not an oversight).
- Voice transcription has never run on a real device — only verified to
  compile, degrade gracefully when unsupported, and not crash the bundle.
- No automated test suite exists (unchanged from prior phases).
- The modal-density note from the prior compliance audit still applies —
  this pass added more inline (non-modal) UI for Ask MoMo specifically,
  which modestly improves this, but create/edit forms elsewhere still lean
  on bottom sheets.

## 19. Backend endpoints that are missing

- **No audio/speech endpoint of any kind** — confirmed via full-codebase
  grep before writing voice code. This is why transcription happens
  on-device rather than server-side; there was nothing to call.
- **No currency other than XAF/GHS/UGX configured** — not a missing
  endpoint, but a missing/incomplete deployment configuration
  (`DEFAULT_CURRENCY`/`SUPPORTED_CURRENCIES` env vars need `ZAR` added on
  the backend for this app's stated market to actually work end-to-end).

  **Update, Phase F.1 (backend):** resolved — the backend's default
  currency was changed to ZAR and this app's `FALLBACK_CURRENCY` already
  matched, so no mobile change was needed once the backend fix shipped.
  See the backend's `docs/PHASE_F1_REPORT.md`.

No endpoints were invented to work around either of these — both are
reported here instead, per the spec's explicit instruction not to silently
paper over a missing backend capability.
