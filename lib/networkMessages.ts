/**
 * Wording for "the request got no answer". A READ that fails can simply be retried. A WRITE (payment, order, join...) that
 * got no answer may still have succeeded on the server, so the user is told to check before trying again.
 * Pure module, no imports.
 */
export const isWriteMethod = (method: string | undefined): boolean => (method ?? "GET").toUpperCase() !== "GET"

export function networkErrorMessage(method: string | undefined): string {
  return isWriteMethod(method)
    ? "We couldn't reach PULA, so we can't confirm this went through. Check your connection, then check your activity before trying again."
    : "Couldn't reach PULA. Check your connection and try again."
}
