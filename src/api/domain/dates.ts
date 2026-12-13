const MS_PER_DAY = 86_400_000;

/**
 * Formats a Date or YYYY-MM-DD string into canonical UTC YYYY-MM-DD.
 */
export function toUtcDateString(input: Date | string): string {
  if (typeof input === 'string') {
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(input.trim());
    if (match && match[1]) {
      return match[1];
    }
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid date string: ${input}`);
    }
    return parsed.toISOString().slice(0, 10);
  }
  return input.toISOString().slice(0, 10);
}

/**
 * Parses a YYYY-MM-DD string into a UTC midnight Date object.
 */
export function parseUtcDate(dateStr: string): Date {
  const normalized = toUtcDateString(dateStr);
  const parts = normalized.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
}

/**
 * Adds a whole number of days to a YYYY-MM-DD UTC date string.
 */
export function addDaysUtc(dateStr: string, days: number): string {
  const base = parseUtcDate(dateStr);
  const next = new Date(base.getTime() + days * MS_PER_DAY);
  return toUtcDateString(next);
}

/**
 * Adds months deterministically in UTC, clamping day-of-month to the target month's length
 * (e.g. 2026-01-31 + 1 month = 2026-02-28).
 */
export function addMonthsUtc(dateStr: string, months: number): string {
  const base = parseUtcDate(dateStr);
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth();
  const day = base.getUTCDate();

  const totalMonths = year * 12 + month + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;

  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return toUtcDateString(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

/**
 * Computes signed whole days from `fromDateStr` to `toDateStr` (positive when `to` is in the future).
 */
export function diffDaysUtc(fromDateStr: string, toDateStr: string): number {
  const from = parseUtcDate(fromDateStr).getTime();
  const to = parseUtcDate(toDateStr).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}
