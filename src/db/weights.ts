import { toDayKey } from '../domain/dates';
import { parseNumber } from '../domain/numbers';
import type { AppDb } from './db';
import { getProfile } from './profile';
import { getSetting, setSetting } from './settings';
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

/** Один раз делает вес из анкеты первой точкой графика (датой заполнения анкеты). */
export async function ensureStartWeight(db: AppDb): Promise<void> {
  if (await getSetting(db, 'startWeightAdded')) return;
  const profile = await getProfile(db);
  if (!profile) return;
  const dayKey = toDayKey(new Date(profile.createdAt));
  const existing = await db.weights.where('dayKey').equals(dayKey).first();
  if (!existing || existing.deletedAt !== null) await saveWeight(db, dayKey, String(profile.weightKg));
  await setSetting(db, 'startWeightAdded', 1);
}
