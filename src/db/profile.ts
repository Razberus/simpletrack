import type { AppDb } from './db';
import type { Base, Profile } from './types';

export type ProfileData = Omit<Profile, keyof Base>;

export const getProfile = (db: AppDb): Promise<Profile | undefined> =>
  db.profile.filter((p) => p.deletedAt === null).first();

export function saveProfile(db: AppDb, data: ProfileData): Promise<void> {
  return db.transaction('rw', db.profile, async () => {
    const old = await getProfile(db);
    const now = Date.now();
    await db.profile.put(
      old
        ? { ...old, ...data, updatedAt: now, version: old.version + 1 }
        : { ...data, id: crypto.randomUUID(), userId: 'local', createdAt: now, updatedAt: now, deletedAt: null, version: 1 },
    );
  });
}
