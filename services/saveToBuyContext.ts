import type { SaveToBuyVertical } from '../types/saveToBuy';

/**
 * The Save-to-Buy request the user chose to shop for. It only travels with the EXISTING checkout request as
 * `saveToBuyRequestId`; the server validates it and the order merely references it. Held in memory for the session.
 */
export interface ActiveSaveToBuy {
  id: string; vertical: SaveToBuyVertical; purpose: string; requestedAmount: number; currency: string;
}
let active: ActiveSaveToBuy | null = null;

export const setActiveSaveToBuy = (a: ActiveSaveToBuy) => { active = a; };
export const clearActiveSaveToBuy = () => { active = null; };
export function getActiveSaveToBuy(...verticals: SaveToBuyVertical[]): ActiveSaveToBuy | null {
  if (!active) return null;
  return verticals.length === 0 || verticals.includes(active.vertical) ? active : null;
}
