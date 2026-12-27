import { BASE_FOODS, BASE_SERVINGS, type BaseRow } from '../domain/baseFoods';
import { searchText } from '../domain/search';
import type { AppDb } from './db';
import type { Food } from './types';

const fields = (f: Food): string =>
  JSON.stringify([f.name, f.category, f.calories, f.protein, f.fat, f.carbs, f.fiber ?? null, f.source, f.deletedAt, f.servings]);

function toFood([id, name, category, calories, protein, fat, carbs, fiber, source]: BaseRow, old: Food | undefined, now: number): Food {
  const piece = BASE_SERVINGS[id];
  return {
    id,
    userId: 'local',
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
    deletedAt: null,
    version: (old?.version ?? 0) + 1,
    name,
    category,
    calories,
    protein,
    fat,
    carbs,
    ...(fiber === null ? {} : { fiber }),
    servings: piece ? [{ id: `${id}-piece`, ...piece }] : [],
    origin: 'base',
    source: piece ? `${source}. Вес штуки средний: ГОСТ 31654-2012, скорлупа 12 %` : source,
    searchText: searchText(name, undefined, category),
  };
}

/** Приводит продукты базы в телефоне к списку из приложения. Свои продукты и дневник не трогает. */
export function syncBaseFoods(db: AppDb, rows: BaseRow[] = BASE_FOODS): Promise<void> {
  return db.transaction('rw', db.foods, async () => {
    const now = Date.now();
    const stored = new Map((await db.foods.filter((f) => f.origin === 'base').toArray()).map((f) => [f.id, f]));
    const changed: Food[] = [];
    for (const row of rows) {
      const old = stored.get(row[0]);
      stored.delete(row[0]);
      const next = toFood(row, old, now);
      if (!old || fields(old) !== fields(next)) changed.push(next);
    }
    // Убранные из списка скрываются, записи дневника с ними остаются.
    for (const old of stored.values()) {
      if (old.deletedAt === null) changed.push({ ...old, deletedAt: now, updatedAt: now, version: old.version + 1 });
    }
    await db.foods.bulkPut(changed);
  });
}
