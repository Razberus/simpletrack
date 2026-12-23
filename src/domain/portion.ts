import type { FoodLog, Nutrients } from '../db/types';

export type Totals = Nutrients & { fiber: number; fiberMissing: number };

export function scale(n: Nutrients & { fiber?: number }, grams: number): Totals {
  const k = grams / 100;
  return {
    calories: n.calories * k,
    protein: n.protein * k,
    fat: n.fat * k,
    carbs: n.carbs * k,
    fiber: (n.fiber ?? 0) * k,
    fiberMissing: n.fiber === undefined ? 1 : 0,
  };
}

/** Итог без округления; fiberMissing — у скольких записей клетчатка не указана. */
export function sumLogs(logs: Pick<FoodLog, 'snapshot' | 'grams'>[]): Totals {
  const total: Totals = { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, fiberMissing: 0 };
  for (const log of logs) {
    const part = scale(log.snapshot, log.grams);
    for (const key of Object.keys(total) as (keyof Totals)[]) total[key] += part[key];
  }
  return total;
}

export const one = (value: number): string => value.toLocaleString('ru', { maximumFractionDigits: 1 });
