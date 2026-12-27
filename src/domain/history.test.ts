import { describe, expect, it } from 'vitest';
import type { FoodLog } from '../db/types';
import { average, history, lastDays } from './history';

const log = (dayKey: string, grams: number, deletedAt: number | null = null) =>
  ({ dayKey, grams, deletedAt, snapshot: { name: 'т', calories: 100, protein: 10, fat: 0, carbs: 0 } }) as FoodLog;

describe('история', () => {
  it('берёт календарные дни, включая сегодня', () => {
    expect(lastDays('2026-03-02', 3)).toEqual(['2026-02-28', '2026-03-01', '2026-03-02']);
  });
  it('среднее считает только по дням с записями, удалённые не входят', () => {
    const days = history([log('2026-03-01', 100), log('2026-03-02', 300), log('2026-02-28', 500, 1)], lastDays('2026-03-02', 7));
    expect(days).toHaveLength(7);
    expect(average(days)).toMatchObject({ days: 2, calories: 200, protein: 20 });
    expect(average(history([], lastDays('2026-03-02', 7)))).toBeNull();
  });
});
