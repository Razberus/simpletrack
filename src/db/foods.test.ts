import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from './backup';
import { AppDb } from './db';
import { deleteFood, findFoods, saveFood, type FoodData } from './foods';

const data: FoodData = {
  name: 'Кефир', barcode: '123', category: 'Молочные', calories: 50, protein: 3, fat: 2.5, carbs: 4,
  servings: [{ id: 's', name: '1 стакан', grams: 250 }],
};

describe('продукты в базе', () => {
  it('создаёт, изменяет, удаляет и попадает в файл', async () => {
    const db = new AppDb('foods-test');
    const food = await saveFood(db, data);
    await expect(saveFood(db, { ...data, name: 'Другой' })).rejects.toThrow('штрих-код');
    await saveFood(db, { ...data, name: 'Ряженка' }, food.id);
    expect((await findFoods(db, 'ряж')).map((f) => f.version)).toEqual([2]);
    expect(() => parseBackup('{}')).toThrow();
    expect(parseBackup((await createBackup(db, 't')).text).tables.foods).toHaveLength(1);
    await deleteFood(db, (await findFoods(db, ''))[0]!);
    expect(await findFoods(db, '')).toHaveLength(0);
    await saveFood(db, data);
    expect(await findFoods(db, '')).toHaveLength(1);
  });
});
