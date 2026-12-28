import { AppError } from '../domain/errors';
import { matches, searchText } from '../domain/search';
import type { AppDb } from './db';
import type { Base, Food } from './types';

export type FoodData = Omit<Food, keyof Base | 'searchText' | 'origin' | 'source'>;

export async function findFoods(db: AppDb, query: string): Promise<Food[]> {
  const found = await db.foods.filter((f) => f.deletedAt === null && matches(f.searchText, query)).toArray();
  return found.sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

/** Создаёт свой продукт или изменяет его, если передан id. */
export function saveFood(db: AppDb, data: FoodData, id?: string): Promise<Food> {
  return db.transaction('rw', db.foods, async () => {
    if (data.barcode) {
      const twin = await db.foods.where('barcode').equals(data.barcode).filter((f) => f.deletedAt === null && f.id !== id).first();
      if (twin) throw new AppError('BARCODE_TAKEN', `Этот штрих-код уже есть у продукта «${twin.name}»`);
    }
    const old = id ? await db.foods.get(id) : undefined;
    const now = Date.now();
    const food: Food = {
      ...(old ?? { id: crypto.randomUUID(), userId: 'local', createdAt: now, deletedAt: null, version: 0, origin: 'own', source: 'упаковка' }),
      ...data,
      searchText: searchText(data.name, data.brand, data.category),
      updatedAt: now,
      version: (old?.version ?? 0) + 1,
    };
    await db.foods.put(food);
    return food;
  });
}

export async function deleteFood(db: AppDb, food: Food): Promise<void> {
  const now = Date.now();
  await db.foods.update(food.id, { deletedAt: now, updatedAt: now, version: food.version + 1 });
}

export const findByBarcode = (db: AppDb, barcode: string): Promise<Food | undefined> =>
  db.foods.filter((f) => f.deletedAt === null && f.barcode === barcode).first();
