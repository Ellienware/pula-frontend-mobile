/**
 * Validation and request-building for starting a collective purchase on mobile. Pure and tested.
 * The server remains the authority: it enforces the supplier minimum, prices and permissions. This only stops obviously
 * incomplete or impossible requests before they are sent, and never works out a price.
 */

export type ShortfallPolicy = "CANCEL" | "EXTEND" | "ASK_PARTICIPANTS"

export interface BulkCreateForm {
  productId: string
  name: string
  description: string
  targetPacks: string
  deadlineDays: number | null
  shortfallPolicy: ShortfallPolicy
  allowSelfCollection: boolean
  allowSupplierDelivery: boolean
  allowPulaRide: boolean
  collectionNote: string
}

export interface CreateGroupRequest {
  name: string
  description?: string
  wholesaleProductId: string
  targetPacks: number
  deadline: string
  shortfallPolicy: ShortfallPolicy
  allowSelfCollection: boolean
  allowSupplierDelivery: boolean
  allowPulaRide: boolean
  collectionNote?: string
}

export const DEADLINE_CHOICES = [3, 7, 14, 30] as const

export const emptyBulkForm = (): BulkCreateForm => ({
  productId: "", name: "", description: "", targetPacks: "100", deadlineDays: 7, shortfallPolicy: "CANCEL",
  allowSelfCollection: true, allowSupplierDelivery: false, allowPulaRide: false, collectionNote: "",
})

/** End of the day, N days from `now` (UTC midnight + 1 day - 1 s), as an ISO string. */
export function deadlineFromDays(now: Date, days: number): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, 23, 59, 59))
  return d.toISOString()
}

export type BulkFormErrors = Partial<Record<"productId" | "name" | "targetPacks" | "deadlineDays" | "fulfilment", string>>

export function validateBulkForm(f: BulkCreateForm, minPacks?: number): BulkFormErrors {
  const errors: BulkFormErrors = {}
  if (!f.productId) errors.productId = "Choose a wholesale product."
  const name = f.name.trim()
  if (!name) errors.name = "Give the group a name."
  else if (name.length > 200) errors.name = "Keep the name under 200 characters."
  const raw = f.targetPacks.trim()
  const packs = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(packs) || packs < 1) errors.targetPacks = "Enter a whole number of packs, 1 or more."
  else if (minPacks && packs < minPacks) errors.targetPacks = `The supplier's minimum is ${minPacks} pack${minPacks === 1 ? "" : "s"}.`
  if (f.deadlineDays == null || !DEADLINE_CHOICES.includes(f.deadlineDays as (typeof DEADLINE_CHOICES)[number])) errors.deadlineDays = "Choose a deadline."
  if (!f.allowSelfCollection && !f.allowSupplierDelivery && !f.allowPulaRide) errors.fulfilment = "Allow at least one way to receive the goods."
  return errors
}

export function buildCreateRequest(f: BulkCreateForm, now: Date): CreateGroupRequest {
  const description = f.description.trim()
  const note = f.collectionNote.trim()
  return {
    name: f.name.trim(),
    ...(description ? { description } : {}),
    wholesaleProductId: f.productId,
    targetPacks: Number(f.targetPacks.trim()),
    deadline: deadlineFromDays(now, f.deadlineDays ?? 7),
    shortfallPolicy: f.shortfallPolicy,
    allowSelfCollection: f.allowSelfCollection,
    allowSupplierDelivery: f.allowSupplierDelivery,
    allowPulaRide: f.allowPulaRide,
    ...(note ? { collectionNote: note } : {}),
  }
}
