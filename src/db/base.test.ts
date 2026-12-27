import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BASE_FOODS } from '../domain/baseFoods';
import { parseFiber, parseNutrients } from '../domain/food';
import { createBackup, parseBackup } from './backup';
import { syncBaseFoods } from './base';
import { AppDb } from './db';
import { findFoods, saveFood } from './foods';

let db: AppDb;
beforeEach(() => {
  db = new AppDb(`base-${Math.random()}`);
});
afterEach(() => db.delete());

describe('стартовая база', () => {
  it('все строки проходят проверки продукта, id не повторяются', () => {
    expect(BASE_FOODS).toHaveLength(116);
    expect(new Set(BASE_FOODS.map((r) => r[0])).size).toBe(116);
    for (const [, name, , calories, protein, fat, carbs, fiber, source] of BASE_FOODS) {
      const n = parseNutrients({ calories: `${calories}`, protein: `${protein}`, fat: `${fat}`, carbs: `${carbs}` });
      expect(() => parseFiber(fiber === null ? '' : `${fiber}`, n), name).not.toThrow();
      expect(source).not.toBe('');
    }
  });

  it('загружается один раз, не трогает свои продукты и входит в файл сохранения', async () => {
    const own = await saveFood(db, { name: 'Свой', category: '', calories: 1, protein: 0, fat: 0, carbs: 0, servings: [] });
    await syncBaseFoods(db);
    await syncBaseFoods(db);
    expect(await db.foods.count()).toBe(117);
    expect((await db.foods.get('base-sk-6.6.4'))?.version).toBe(1);
    expect(await db.foods.get(own.id)).toEqual(own);
    expect((await findFoods(db, 'гречка ядрица'))[0]?.origin).toBe('base');
    const { text } = await createBackup(db, 't');
    expect(parseBackup(text).tables.foods).toHaveLength(117);
  });

  it('обновляет изменённые и скрывает убранные', async () => {
    await syncBaseFoods(db);
    const [first] = BASE_FOODS;
    await syncBaseFoods(db, [[first![0], 'Новое имя', first![2], 1, 0, 0, 0, null, 'x']]);
    expect((await db.foods.get(first![0]))?.name).toBe('Новое имя');
    expect((await findFoods(db, '')).length).toBe(1);
    await syncBaseFoods(db);
    expect((await findFoods(db, '')).length).toBe(116);
  });
});
