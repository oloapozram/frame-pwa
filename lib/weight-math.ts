export type WeightEntry = {
  id: string;
  date: string; // ISO date string YYYY-MM-DD
  weight: number; // kg
  bodyFat?: number;
};

export type EnrichedEntry = WeightEntry & {
  ma: number | null; // moving average
};

/**
 * Returns enriched entries with a rolling moving average.
 * windowDays defaults to 7.
 * Entries must be sorted ascending by date before calling.
 */
export function movingAverage(
  entries: WeightEntry[],
  windowDays = 7
): EnrichedEntry[] {
  if (!entries.length) return [];

  // Sort ascending by date
  const sorted = [...entries].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  return sorted.map((entry, i) => {
    const entryDate = new Date(entry.date).getTime();
    const windowStart = entryDate - (windowDays - 1) * 24 * 60 * 60 * 1000;

    const windowEntries = sorted
      .slice(0, i + 1)
      .filter((e) => new Date(e.date).getTime() >= windowStart);

    const ma =
      windowEntries.length > 0
        ? windowEntries.reduce((sum, e) => sum + e.weight, 0) /
          windowEntries.length
        : null;

    return { ...entry, ma };
  });
}

/**
 * Returns the average weight for a given week.
 * weeksAgo=0 → current week (Mon-Sun or last 7 days from today).
 * weeksAgo=1 → previous week.
 * Returns null if no entries in that window.
 */
export function weekAverage(
  entries: WeightEntry[],
  weeksAgo = 0
): number | null {
  if (!entries.length) return null;

  const now = new Date();
  const endMs = now.getTime() - weeksAgo * 7 * 24 * 60 * 60 * 1000;
  const startMs = endMs - 7 * 24 * 60 * 60 * 1000;

  const inWindow = entries.filter((e) => {
    const t = new Date(e.date).getTime();
    return t > startMs && t <= endMs;
  });

  if (!inWindow.length) return null;
  return inWindow.reduce((sum, e) => sum + e.weight, 0) / inWindow.length;
}

/**
 * Returns absolute and percent change from first to last entry.
 */
export function totalChange(entries: WeightEntry[]): {
  absolute: number;
  percent: number;
} {
  if (entries.length < 2) return { absolute: 0, percent: 0 };

  const sorted = [...entries].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const first = sorted[0].weight;
  const last = sorted[sorted.length - 1].weight;
  const absolute = last - first;
  const percent = first !== 0 ? (absolute / first) * 100 : 0;

  return { absolute, percent };
}
