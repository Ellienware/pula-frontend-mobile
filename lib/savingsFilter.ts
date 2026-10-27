/** Filtering for the Savings list. Pure: stokvels are circles whose `type` is STOKVEL. */
export type SavingsFilter = 'ALL' | 'CIRCLES' | 'STOKVELS';

export const SAVINGS_FILTERS: { value: SavingsFilter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'CIRCLES', label: 'Circles' },
  { value: 'STOKVELS', label: 'Stokvels' },
];

export function filterSavings<T extends { type: string }>(items: readonly T[] | null | undefined, filter: SavingsFilter): T[] {
  const list = items ?? [];
  if (filter === 'STOKVELS') return list.filter((c) => c.type === 'STOKVEL');
  if (filter === 'CIRCLES') return list.filter((c) => c.type !== 'STOKVEL');
  return [...list];
}

export function emptySavingsMessage(filter: SavingsFilter): { title: string; description: string } {
  if (filter === 'STOKVELS') return { title: 'No stokvels yet', description: 'Discover a stokvel to join, or start your own.' };
  if (filter === 'CIRCLES') return { title: 'No circles yet', description: 'Create a savings goal, a rotating pot, or a shared expense pool.' };
  return { title: 'Nothing here yet', description: 'Start a circle or join a stokvel to begin saving with others.' };
}
