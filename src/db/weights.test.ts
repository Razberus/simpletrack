import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BASE_SERVINGS } from '../domain/baseFoods';
import { syncBaseFoods } from './base';
import { AppDb } from './db';
import { deleteFood, findByBarcode, saveFood } from './foods';
import { deleteWeight, listWeights, saveWeight } from './weights';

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
