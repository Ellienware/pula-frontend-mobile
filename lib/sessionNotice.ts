/**
 * Remembers WHY the user landed on the login screen, so a 401 mid-session says "your session ended" instead of silently
 * dropping them there. Module-level and in-memory: it is read once by the login screen and cleared. Pure, no imports.
 */
let expired = false;

export function markSessionExpired(): void {
  expired = true;
}

/** Returns true once, then resets, so the notice shows a single time. */
export function consumeSessionExpired(): boolean {
  const was = expired;
  expired = false;
  return was;
}
