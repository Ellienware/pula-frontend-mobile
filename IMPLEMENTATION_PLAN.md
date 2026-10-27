# Implementation Plan — MoMo Super-App Polish Pass

Based on inspecting the actual codebase (not assumptions). Findings first,
then the plan.

## Audit findings

1. **Currency bug**: `types/api.ts`'s `CurrencyConfigResponse.supported`
   doesn't match the backend's actual field name, `supportedCurrencies`
   (confirmed in `ConfigController.java`). This has been silently broken —
   `currencyQuery.data?.supported` was always `undefined`.
2. **Hardcoded XAF fallbacks**: `app/ride/pay-taxi.tsx` (×2) and
   `app/driver/index.tsx` (×1) fall back to/hardcode `'XAF'` instead of
   using the live config or a market-appropriate default.
3. **Backend currency default**: confirmed in `application.yml` — the
   backend ships defaulting to `DEFAULT_CURRENCY=XAF`, `SUPPORTED_CURRENCIES=XAF,GHS,UGX`.
   ZAR isn't in that list. This is an env var on the backend, not something
   fixable from the mobile client — flagged clearly in the final report
   rather than silently worked around.
4. **`MoneyDisplay`/`formatMoney`** already use `Intl.NumberFormat` keyed
   off whatever currency code the backend returns — this is already the
   "centralized formatter, no hardcoded R" architecture the spec wants. No
   rework needed there, just removing the XAF fallbacks above.
5. **Theme tokens are centralized** (`constants/theme.ts`) and every
   component/screen already reads from them rather than hardcoding colors
   — a full palette swap is low-risk and will propagate automatically.
6. **Ask MoMo backend contract already supports images**:
   `AssistantRequest.imageDataUrl` exists, validated server-side as a
   `data:image/...;base64,...` string under ~8MB
   (`AssistantService.validateImageDataUrl`). No backend gap for image
   input — just needs a client-side picker.
7. **No backend voice/audio/speech capability exists anywhere** (confirmed
   via full-codebase grep). Voice input can only work as: record → **on-
   device** transcription → send the resulting text through the existing
   `/assistant/interpret` text path. There is no way to send audio to the
   backend for it to transcribe.
8. **Dependency mismatch found and fixed**: `react-dom` was pinned
   `^19.2.8` against `react@19.2.3` — a genuine version conflict causing
   `npm install` to fail without `--legacy-peer-deps`. Fixed by pinning
   `react-dom` to `19.2.3` to match. No `--force`/`--legacy-peer-deps` used.
9. **Expo Go conflict**: the spec asks to prioritize Android + Expo Go
   (§24) *and* asks for voice-to-text (§13). These are in tension — real
   on-device speech recognition requires a native module
   (`expo-speech-recognition`, the only viable Expo-ecosystem option),
   which ships a config plugin and therefore requires a custom development
   build. It cannot run inside the stock Expo Go app from the store. This
   is called out explicitly in the final report; the feature is built with
   a runtime capability check so it fails gracefully (clear message, not a
   crash) when running in plain Expo Go.

## Plan

1. Fix the `CurrencyConfigResponse` field name bug and remove all
   hardcoded `'XAF'` fallbacks.
2. Reskin `constants/theme.ts` to an original MoMo-inspired yellow/black/
   charcoal palette (not copying MTN's exact UI or logo) — since tokens are
   centralized, this propagates through Button, tab bar, FAB, badges, etc.
   automatically.
3. Add image input to Ask MoMo: `expo-image-picker` (camera + gallery),
   `expo-image-manipulator` to resize/compress before base64-encoding,
   preview/remove/replace UI, wired to the existing `imageDataUrl` field.
4. Add voice input to Ask MoMo: `expo-audio` for recording (Expo Go
   compatible) + `expo-speech-recognition` for on-device transcription
   (requires a dev build — degrades gracefully otherwise), with an
   editable transcript before sending, and explicit handling for every
   failure mode the spec lists.
5. Restyle the Ask MoMo proposal card to look like a structured card
   embedded in the conversation rather than a bare button, matching the
   spec's mockup more closely.
6. Register new config plugins in `app.json` (image picker permission
   strings, speech recognition plugin, audio recording permission).
7. Final sweep: search for `XAF`/`FCFA`/`CFA`, `localhost`/`127.0.0.1`,
   `mock`/`TODO`/`FIXME` per §31, and resolve or document each hit.
8. `tsc --noEmit` + `expo export` (iOS + web) to verify everything still
   compiles and bundles.
9. Write the final report per §32, including the backend currency-config
   gap and the Expo Go / voice-recognition tension named explicitly.
