/** Groups notifications under Today / Yesterday / Earlier for a readable list. Pure and tested; uses the device's local day. */
export interface NotificationLike { id: string; createdAt: string }
export interface NotificationSection<T> { title: string; data: T[] }

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function groupNotifications<T extends NotificationLike>(items: readonly T[] | null | undefined, now: Date): NotificationSection<T>[] {
  const today = startOfDay(now);
  const yesterday = today - 24 * 60 * 60 * 1000;
  const buckets: Record<'Today' | 'Yesterday' | 'Earlier', T[]> = { Today: [], Yesterday: [], Earlier: [] };
  const sorted = [...(items ?? [])].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  for (const n of sorted) {
    const t = new Date(n.createdAt).getTime();
    if (Number.isNaN(t)) buckets.Earlier.push(n);
    else if (t >= today) buckets.Today.push(n);
    else if (t >= yesterday) buckets.Yesterday.push(n);
    else buckets.Earlier.push(n);
  }
  return (['Today', 'Yesterday', 'Earlier'] as const).filter((k) => buckets[k].length > 0).map((k) => ({ title: k, data: buckets[k] }));
}
