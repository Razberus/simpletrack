import { parseNumber } from '../domain/numbers';
import type { AppDb } from './db';
import type { Weight } from './types';

export const listWeights = (db: AppDb): Promise<Weight[]> =>
  db.weights.orderBy('dayKey').filter((w) => w.deletedAt === null).toArray();

/** Одна запись на день: повторный ввод заменяет вес. */
export function saveWeight(db: AppDb, dayKey: string, value: string): Promise<void> {
  const weight = parseNumber(value, 'Вес', { min: 30, max: 300 });
  return db.transaction('rw', db.weights, async () => {
    const old = await db.weights.where('dayKey').equals(dayKey).first();
    const now = Date.now();
    await db.weights.put({
      ...(old ?? { id: crypto.randomUUID(), userId: 'local', createdAt: now, version: 0 }),
      dayKey,
      weight,
      deletedAt: null,
      updatedAt: now,
      version: (old?.version ?? 0) + 1,
    });
  });
}

export async function deleteWeight(db: AppDb, w: Weight): Promise<void> {
  const now = Date.now();
  await db.weights.put({ ...w, deletedAt: now, updatedAt: now, version: w.version + 1 });
}
