import { shiftDay } from './dates';
import { sumLogs, type Totals } from './portion';
import type { FoodLog } from '../db/types';

export type DayTotals = { dayKey: string; count: number; total: Totals };

/** Последние count календарных дней, включая today, от старого к новому. */
export const lastDays = (today: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => shiftDay(today, i - count + 1));

export function history(logs: FoodLog[], days: string[]): DayTotals[] {
  return days.map((dayKey) => {
    const own = logs.filter((l) => l.dayKey === dayKey && l.deletedAt === null);
    return { dayKey, count: own.length, total: sumLogs(own) };
  });
}

/** Среднее только по дням с записями; null, если записей нет. */
export function average(days: DayTotals[]) {
  const filled = days.filter((d) => d.count > 0);
  if (!filled.length) return null;
  const mean = (key: 'calories' | 'protein' | 'fat' | 'carbs') => filled.reduce((s, d) => s + d.total[key], 0) / filled.length;
  return { days: filled.length, calories: mean('calories'), protein: mean('protein'), fat: mean('fat'), carbs: mean('carbs') };
}
