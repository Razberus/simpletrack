import { timezoneOffsetNow } from '../domain/dates';
import { parseNumber } from '../domain/numbers';
import type { AppDb } from './db';
import type { Food, FoodLog, Serving } from './types';

export const MEALS: [FoodLog['mealType'], string][] = [
  ['breakfast', 'Завтрак'],
  ['snack1', 'Перекус 1'],
  ['lunch', 'Обед'],
  ['snack2', 'Перекус 2'],
  ['dinner', 'Ужин'],
];

export async function dayLogs(db: AppDb, dayKey: string): Promise<FoodLog[]> {
  const logs = await db.foodLogs.where('dayKey').equals(dayKey).filter((l) => l.deletedAt === null).toArray();
  return logs.sort((a, b) => a.createdAt - b.createdAt);
}

export function toGrams(amount: string, serving: Serving | null): { amount: number; grams: number } {
  const value = parseNumber(amount, serving ? 'Количество порций' : 'Граммы', { min: 0.1, max: serving ? 100 : 5000 });
  return { amount: value, grams: serving ? value * serving.grams : value };
}

export async function addLog(
  db: AppDb,
  input: { food: Food; dayKey: string; mealType: FoodLog['mealType']; amount: string; serving: Serving | null },
): Promise<void> {
  const { food, serving } = input;
  const now = Date.now();
  await db.foodLogs.add({
    id: crypto.randomUUID(), userId: 'local', createdAt: now, updatedAt: now, deletedAt: null, version: 1,
    dayKey: input.dayKey,
    timezoneOffset: timezoneOffsetNow(),
    mealType: input.mealType,
    foodId: food.id,
    // Копия цифр продукта: изменение или удаление продукта не меняет дневник.
    snapshot: {
      name: food.name, brand: food.brand, calories: food.calories,
      protein: food.protein, fat: food.fat, carbs: food.carbs, fiber: food.fiber,
    },
    servingName: serving?.name ?? null,
    servingGrams: serving?.grams ?? null,
    ...toGrams(input.amount, serving),
  });
}
