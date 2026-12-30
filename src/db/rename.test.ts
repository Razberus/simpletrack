import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDb } from './db';
import { saveFood } from './foods';
import { addLog, outdatedLogs } from './logs';

let db: AppDb;
beforeEach(() => {
  db = new AppDb(`rename-${Math.random()}`);
});
afterEach(() => db.delete());

describe('пересчёт после переименования порции', () => {
  it('находит порцию по id и обновляет название и вес', async () => {
    const data = { name: 'Хлеб', category: '', calories: 200, protein: 8, fat: 2, carbs: 40 };
    const old = await saveFood(db, { ...data, servings: [{ id: 's', name: 'кусок', grams: 30 }] });
    await addLog(db, { food: old, dayKey: '2026-03-01', mealType: 'lunch', amount: '2', serving: old.servings[0]! });
    const next = await saveFood(db, { ...data, servings: [{ id: 's', name: 'ломтик', grams: 35 }] }, old.id);
    expect((await outdatedLogs(db, next, old))[0]).toMatchObject({ servingName: 'ломтик', servingGrams: 35, grams: 70 });
  });
});
