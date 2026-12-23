import type { AppDb } from './db';

export async function getSetting(db: AppDb, key: string): Promise<string | number | undefined> {
  return (await db.settings.where('key').equals(key).first())?.value;
}

export function setSetting(db: AppDb, key: string, value: string | number): Promise<void> {
  return db.transaction('rw', db.settings, async () => {
    const old = await db.settings.where('key').equals(key).first();
    const now = Date.now();
    await db.settings.put(
      old
        ? { ...old, value, updatedAt: now, version: old.version + 1 }
        : { id: crypto.randomUUID(), userId: 'local', createdAt: now, updatedAt: now, deletedAt: null, version: 1, key, value },
    );
  });
}
