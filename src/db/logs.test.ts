import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { sumLogs } from '../domain/portion';
import { createBackup, parseBackup } from './backup';
import { AppDb } from './db';
import { deleteFood, saveFood } from './foods';
import { addLog, dayLogs } from './logs';

const base = { category: '', protein: 10, fat: 5, carbs: 20, calories: 165, servings: [] };

describe('дневник', () => {
  it('считает порции и граммы и не зависит от продукта', async () => {
    const db = new AppDb('logs-test');
    const bar = await saveFood(db, { ...base, name: 'Печенье', fiber: 8, servings: [{ id: 's', name: '1 шт', grams: 40 }] });
    const soup = await saveFood(db, { ...base, name: 'Суп' });
    const day = { dayKey: '2026-01-05', mealType: 'lunch' as const };
    await addLog(db, { ...day, food: bar, amount: '2', serving: bar.servings[0]! });
    await addLog(db, { ...day, food: soup, amount: '150', serving: null });
    await deleteFood(db, bar);
    const total = sumLogs(await dayLogs(db, '2026-01-05'));
    expect(total.calories).toBeCloseTo(379.5);
    expect(total.protein).toBeCloseTo(23);
    expect(total.fiber).toBeCloseTo(6.4);
    expect(total.fiberMissing).toBe(1);
    expect(await dayLogs(db, '2026-01-06')).toHaveLength(0);
    expect(parseBackup((await createBackup(db, 't')).text).tables.foodLogs).toHaveLength(2);
  });
});
