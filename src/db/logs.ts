import { timezoneOffsetNow } from '../domain/dates';
import { parseNumber } from '../domain/numbers';
import type { AppDb } from './db';
import type { Food, FoodLog, Serving } from './types';

export const MEALS: [FoodLog['mealType'], string][] = [
  ['breakfast', 'Завтрак'],
  ['lunch', 'Обед'],
  ['dinner', 'Ужин'],
  ['snack1', 'Перекус'],
];

/** Второй перекус убран: его прежние записи показываются в общем перекусе. */
export const mealGroup = (meal: FoodLog['mealType']): FoodLog['mealType'] => (meal === 'snack2' ? 'snack1' : meal);

export async function dayLogs(db: AppDb, dayKey: string): Promise<FoodLog[]> {
  const logs = await db.foodLogs.where('dayKey').equals(dayKey).filter((l) => l.deletedAt === null).toArray();
  return logs.sort((a, b) => a.createdAt - b.createdAt);
}

/** Что нужно знать о выбранной порции. */
export type Portion = Pick<Serving, 'name' | 'grams'>;

const touch = (log: FoodLog, changes: Partial<FoodLog>): FoodLog =>
  ({ ...log, ...changes, updatedAt: Date.now(), version: log.version + 1 });

const copyOf = (f: Food): FoodLog['snapshot'] => ({
  name: f.name, brand: f.brand, calories: f.calories, protein: f.protein, fat: f.fat, carbs: f.carbs, fiber: f.fiber,
});

export async function updateLog(
  db: AppDb,
  log: FoodLog,
  input: { mealType: FoodLog['mealType']; amount: string; serving: Portion | null },
): Promise<void> {
  await db.foodLogs.put(touch(log, {
    mealType: input.mealType,
    servingName: input.serving?.name ?? null,
    servingGrams: input.serving?.grams ?? null,
    ...toGrams(input.amount, input.serving),
  }));
}

export async function deleteLog(db: AppDb, log: FoodLog): Promise<void> {
  await db.foodLogs.put(touch(log, { deletedAt: Date.now() }));
}

/** Записи продукта, которые изменятся при пересчёте по его новым цифрам. */
export async function outdatedLogs(db: AppDb, food: Food, previous?: Food): Promise<FoodLog[]> {
  const logs = await db.foodLogs.filter((l) => l.foodId === food.id && l.deletedAt === null).toArray();
  return logs.flatMap((log) => {
    // Порция ищется по id из прежней версии продукта: так переживается переименование.
    const oldId = previous?.servings.find((s) => s.name === log.servingName)?.id;
    const serving = food.servings.find((s) => s.id === oldId) ?? food.servings.find((s) => s.name === log.servingName);
    const servingName = serving?.name ?? log.servingName;
    const snapshot = copyOf(food);
    const grams = serving ? log.amount * serving.grams : log.grams;
    const same = grams === log.grams && servingName === log.servingName
      && (Object.keys(snapshot) as (keyof typeof snapshot)[]).every((k) => snapshot[k] === log.snapshot[k]);
    return same ? [] : [touch(log, { snapshot, grams, servingName, servingGrams: serving?.grams ?? log.servingGrams })];
  });
}

export async function saveLogs(db: AppDb, logs: FoodLog[]): Promise<void> {
  await db.foodLogs.bulkPut(logs);
}

export function toGrams(amount: string, serving: Portion | null): { amount: number; grams: number } {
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
    snapshot: copyOf(food),
    servingName: serving?.name ?? null,
    servingGrams: serving?.grams ?? null,
    ...toGrams(input.amount, serving),
  });
}
