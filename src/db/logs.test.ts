import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { sumLogs } from '../domain/portion';
import { createBackup, parseBackup } from './backup';
import { AppDb } from './db';
import { deleteFood, saveFood } from './foods';
import { addLog, dayLogs, deleteLog, mealGroup, outdatedLogs, saveLogs, updateLog } from './logs';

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

  it('старый второй перекус попадает в общий', () => {
    expect([mealGroup('snack2'), mealGroup('lunch')]).toEqual(['snack1', 'lunch']);
  });

  it('изменяет, удаляет и пересчитывает записи', async () => {
    const db = new AppDb('logs-edit');
    const food = await saveFood(db, { ...base, name: 'Батончик', servings: [{ id: 's', name: '1 шт', grams: 40 }] });
    await addLog(db, { food, dayKey: '2026-01-05', mealType: 'lunch', amount: '2', serving: food.servings[0]! });
    expect(await outdatedLogs(db, food)).toHaveLength(0);
    const fixed = await saveFood(db, { ...base, name: 'Батончик', fiber: 5, servings: [{ id: 's', name: '1 шт', grams: 45 }] }, food.id);
    await saveLogs(db, await outdatedLogs(db, fixed));
    const [log] = await dayLogs(db, '2026-01-05');
    expect([log!.grams, log!.snapshot.fiber, log!.version]).toEqual([90, 5, 2]);
    await updateLog(db, log!, { mealType: 'dinner', amount: '100', serving: null });
    const [changed] = await dayLogs(db, '2026-01-05');
    expect([changed!.grams, changed!.mealType, changed!.servingName]).toEqual([100, 'dinner', null]);
    await deleteLog(db, changed!);
    expect(await dayLogs(db, '2026-01-05')).toHaveLength(0);
  });
});
