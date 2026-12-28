import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BASE_SERVINGS } from '../domain/baseFoods';
import { syncBaseFoods } from './base';
import { AppDb } from './db';
import { deleteFood, findByBarcode, saveFood } from './foods';
import { deleteWeight, ensureStartWeight, listWeights, saveWeight } from './weights';

let db: AppDb;
beforeEach(() => {
  db = new AppDb(`w-${Math.random()}`);
});
afterEach(() => db.delete());

describe('вес и порции базы', () => {
  it('хранит одну запись на день и восстанавливает удалённую', async () => {
    await saveWeight(db, '2026-03-01', '80,5');
    await saveWeight(db, '2026-03-01', '80');
    const [w] = await listWeights(db);
    expect(w).toMatchObject({ weight: 80, version: 2 });
    await deleteWeight(db, w!);
    expect(await listWeights(db)).toHaveLength(0);
    await saveWeight(db, '2026-03-01', '79');
    expect(await db.weights.count()).toBe(1);
    expect(() => saveWeight(db, '2026-03-02', '10')).toThrow();
  });
  it('добавляет порцию яйца к уже загруженной базе', async () => {
    await syncBaseFoods(db);
    for (const [id, s] of Object.entries(BASE_SERVINGS)) {
      expect((await db.foods.get(id))?.servings).toEqual([{ id: `${id}-piece`, ...s }]);
    }
  });
});

describe('штрих-код', () => {
  it('находит только неудалённый продукт', async () => {
    const data = { name: 'Т', category: '', barcode: '4600000000001', calories: 1, protein: 0, fat: 0, carbs: 0, servings: [] };
    const food = await saveFood(db, data);
    expect((await findByBarcode(db, data.barcode))?.id).toBe(food.id);
    await deleteFood(db, food);
    expect(await findByBarcode(db, data.barcode)).toBeUndefined();
  });
});

describe('начальный вес', () => {
  it('берётся из анкеты один раз', async () => {
    await db.profile.put({
      id: 'p', userId: 'local', createdAt: new Date(2026, 0, 5, 12).getTime(), updatedAt: 1, deletedAt: null, version: 1,
      sex: 'male', birthDate: '1990-01-01', heightCm: 180, weightKg: 90, targetWeightKg: 80,
      activity: 'min', goal: 'lose', macroPercent: { protein: 25, fat: 30, carbs: 45 }, manualNorm: null,
    });
    await ensureStartWeight(db);
    const [start] = await listWeights(db);
    expect(start).toMatchObject({ dayKey: '2026-01-05', weight: 90 });
    await deleteWeight(db, start!);
    await ensureStartWeight(db);
    expect(await listWeights(db)).toHaveLength(0);
  });
});
