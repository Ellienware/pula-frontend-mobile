/**
 * PULA design tokens.
 *
 * These values are ported 1:1 from the web frontend's `src/index.css`
 * custom properties so the mobile app visually belongs to the same brand.
 * Do not hand-tune colors here without checking the web app's :root block
 * first — they should stay in sync.
 */

/**
 * PULA design tokens — Charcoal / White / Green / Red brand identity
 * ("Save. Shop. Move. Grow."). Green is reserved for primary actions and
 * positive/financial-success indicators; red is reserved for errors, failed
 * payments and security warnings; charcoal drives headings, text, nav and
 * icons; white drives surfaces.
 *
 * Token names (gold/goldStrong/goldSoft, teal/tealStrong/tealSoft) are kept
 * stable even though their values no longer read as literal "gold" or
 * "teal" — every component in the app already references these tokens
 * rather than hardcoding colors, so a palette swap here propagates safely
 * everywhere without touching ~20 files to rename identifiers.
 *   - gold*  = primary accent (PULA Green — save/pay/confirm/success)
 *   - teal*  = secondary accent (PULA Charcoal, not a second accent hue)
 */

export const colors = {
  ink: '#414140',      // PULA Charcoal
  paper: '#f7f7f6',
  card: '#ffffff',     // PULA White
  cardSunken: '#f1f1f0',

  // Primary accent — PULA Green.
  gold: '#38bc37',
  goldStrong: '#1f7a1e',   // text-safe PULA green: 5.44:1 on white (brand #38bc37 is only 2.50:1)
  goldSoft: '#e7f7e6',

  // Secondary accent — PULA Charcoal, keeping the palette anchored in the
  // four brand colors rather than introducing an unrelated hue.
  teal: '#414140',
  tealStrong: '#2c2c2b',
  tealSoft: '#ececeb',

  muted: '#6b6b69',        // 5.34:1 on white, 4.98:1 on paper (was 4.30 / 4.01)
  muted2: '#767674',       // placeholders/disabled hints: 4.54:1 on white (was 2.44)

  line: '#e3e3e1',
  lineStrong: '#cfcfcd',

  success: '#38bc37',
  successStrong: '#1f7a1e',
  successSoft: '#e7f7e6',

  warning: '#8a5a00',      // 5.28:1 on warningSoft (was 3.28)
  warningSoft: '#fbf1dc',

  danger: '#f44336',   // PULA Red
  dangerStrong: '#c62828',
  dangerSoft: '#fdeceb',

  info: '#2563a8',
  infoSoft: '#e8f1fb',

  // Label colour for text sitting ON the brand-green fill: 6.61:1 (charcoal #414140 was only 4.10).
  onPrimary: '#1f1f1e',
  // Text-safe aliases so intent is readable at the call site.
  textGreen: '#1f7a1e',
  textMuted: '#6b6b69',
  textDanger: '#c62828',

  white: '#ffffff',
  transparent: 'transparent',
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  full: 999,
} as const;

export const spacing = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const fontSize = {
  xs: 12,
  sm: 13,
  base: 15,
  md: 16,
  lg: 19,
  xl: 24,
  '2xl': 30,
  '3xl': 38,
} as const;

export const shadow = {
  sm: {
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  lg: {
    shadowColor: colors.ink,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;

/**
 * Semantic colour for a status badge. Money statuses that the simulators produce (SUCCESSFUL, PAID, REFUNDED) are shown in the
 * "simulated" family, never as real success: PULA has no real payment provider connected.
 */
export function statusTone(status: string): { fg: string; bg: string } {
  const simulated = ['SUCCESSFUL', 'PAID', 'REFUNDED'];
  const positive = ['COMPLETED', 'ACTIVE', 'FULFILLED', 'REACHED', 'DELIVERED'];
  const negative = ['FAILED', 'CANCELLED', 'EXPIRED', 'CLOSED', 'REJECTED'];
  const pending = ['PENDING', 'PROCESSING', 'PAYMENT_PROCESSING', 'PENDING_PAYMENT', 'OPEN', 'READY', 'REFUND_PENDING', 'REFUND_DUE', 'ON_HOLD'];

  const f = simulated.includes(status)
    ? statusFamilies.simulated
    : positive.includes(status)
      ? statusFamilies.success
      : negative.includes(status)
        ? statusFamilies.danger
        : pending.includes(status)
          ? statusFamilies.warning
          : statusFamilies.info;
  return { fg: f.fg, bg: f.bg };
}


/** Minimum touch target (iOS 44pt / Android 48dp guidance; 46 keeps both comfortable). */
export const touch = { min: 46 } as const;

export const iconSize = { sm: 16, md: 20, lg: 24, xl: 32 } as const;

export const lineHeight = { tight: 1.25, normal: 1.45, relaxed: 1.6 } as const;

/** Semantic aliases: use these in new code instead of the legacy gold/teal names. */
export const elevation = shadow;

export type StatusFamily = 'neutral' | 'success' | 'warning' | 'danger' | 'simulated' | 'info';

/**
 * Status colour families. Every fg/bg pair is >= 4.5:1 (enforced by tests/themeContrast.test.mjs). Colour is NEVER the only
 * signal: pills also carry text and a symbol, and "simulated" uses a dashed border so demo money cannot look like real settlement.
 */
export const statusFamilies: Record<StatusFamily, { fg: string; bg: string; border: string; dashed?: boolean }> = {
  neutral: { fg: '#414140', bg: '#f1f1f0', border: '#cfcfcd' },
  success: { fg: '#1f7a1e', bg: '#e7f7e6', border: '#7fcf7e' },
  warning: { fg: '#8a5a00', bg: '#fbf1dc', border: '#e6c77e' },
  danger: { fg: '#c62828', bg: '#fdeceb', border: '#ef9a94' },
  simulated: { fg: '#414140', bg: '#ececeb', border: '#414140', dashed: true },
  info: { fg: '#2563a8', bg: '#e8f1fb', border: '#9bbfe6' },
};
