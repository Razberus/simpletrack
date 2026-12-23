import { fullYears, toDayKey } from '../domain/dates';
import { calculateNorm } from '../domain/norm';
import type { AppDb } from './db';
import { getProfile } from './profile';
import type { DayNorm } from './types';

export const listNorms = (db: AppDb): Promise<DayNorm[]> => db.norms.orderBy('dayKey').toArray();

/** Норма действует с указанного дня до следующей записи; для более ранних дней берётся первая. */
export const normFor = (norms: DayNorm[], dayKey: string): DayNorm | undefined =>
  norms.filter((n) => n.dayKey <= dayKey).pop() ?? norms[0];

/** Если норма, цель или активность изменились, запоминает их начиная с сегодняшнего дня. */
export function syncNorm(db: AppDb, today: string): Promise<void> {
  return db.transaction('rw', db.profile, db.foodLogs, db.norms, async () => {
    const profile = await getProfile(db);
    if (!profile) return;
    const values = profile.manualNorm ?? calculateNorm({ ...profile, age: fullYears(profile.birthDate, today) });
    const next = {
      calories: values.calories, protein: values.protein, fat: values.fat, carbs: values.carbs,
      goal: profile.goal, activity: profile.activity, manual: profile.manualNorm !== null,
    };
    const norms = await listNorms(db);
    const current = normFor(norms, today);
    if (current && (Object.keys(next) as (keyof typeof next)[]).every((k) => current[k] === next[k])) return;

    let dayKey = today;
    if (norms.length === 0) {
      // Самая первая запись покрывает и уже заполненные дни.
      const firstLog = await db.foodLogs.orderBy('dayKey').first();
      const created = toDayKey(new Date(profile.createdAt));
      dayKey = [today, created, firstLog?.dayKey ?? today].sort()[0]!;
    }
    const old = norms.find((n) => n.dayKey === dayKey);
    const now = Date.now();
    await db.norms.put({
      ...(old ?? { id: crypto.randomUUID(), userId: 'local', createdAt: now, deletedAt: null, version: 0 }),
      ...next,
      dayKey,
      updatedAt: now,
      version: (old?.version ?? 0) + 1,
    });
  });
}
