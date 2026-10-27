/**
 * Decides what the "business" row in My PULA shows. It is a navigation convenience only: the server authorises every business
 * and branch request, so this never grants anything. Pure module, no imports.
 *
 * - owner:   the user owns a business                          -> "Business workspace"
 * - staff:   the user is assigned to at least one branch       -> "Branch workspace"
 * - start:   the user has neither                              -> low-key "Start a business"
 * - unknown: a lookup failed or is still loading              -> shown as unavailable, never guessed
 */
export type WorkspaceEntryKind = 'owner' | 'staff' | 'start' | 'unknown';

export interface WorkspaceEntryInput {
  /** true/false when known; null while loading or when the lookup failed for a reason other than "no business". */
  hasBusiness: boolean | null;
  /** number of branch assignments when known; null while loading or on failure. */
  assignmentCount: number | null;
}

export function workspaceEntry({ hasBusiness, assignmentCount }: WorkspaceEntryInput): WorkspaceEntryKind {
  if (hasBusiness === true) return 'owner';
  if (assignmentCount !== null && assignmentCount > 0) return 'staff';
  if (hasBusiness === false && assignmentCount === 0) return 'start';
  return 'unknown';
}

/** Admin navigation is shown only when the server told us the role. Anything else (missing, USER, unknown) hides it. */
export function showAdminEntry(role: string | null | undefined): boolean {
  return role === 'ADMIN';
}
