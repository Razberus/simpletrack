import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup } from './backup';
import { AppDb } from './db';
import { listNorms, normFor, syncNorm } from './norms';
import { saveProfile, type ProfileData } from './profile';
import { getSetting, setSetting } from './settings';

const profile: ProfileData = {
  sex: 'male', birthDate: '1996-01-15', heightCm: 180, weightKg: 80, targetWeightKg: 75,
  activity: 'min', goal: 'lose', macroPercent: { protein: 25, fat: 30, carbs: 45 }, manualNorm: null,
};

describe('норма по дням', () => {
  it('сохраняет прошлую норму при смене цели', async () => {
    const db = new AppDb('norms');
    await saveProfile(db, profile);
    await syncNorm(db, '2099-01-01');
    await saveProfile(db, { ...profile, goal: 'keep' });
    await syncNorm(db, '2099-01-05');
    await syncNorm(db, '2099-01-05');
    const norms = await listNorms(db);
    expect(norms).toHaveLength(2);
    expect(normFor(norms, '2099-01-04')?.goal).toBe('lose');
    expect(normFor(norms, '2099-01-05')?.goal).toBe('keep');
    expect(normFor(norms, '2000-01-01')?.goal).toBe('lose');
    const { text } = await createBackup(db, 't');
    await db.norms.clear();
    await restoreBackup(db, parseBackup(text));
    expect(await db.norms.count()).toBe(2);
  });

  it('обновляет хранилище версии 1 без потерь и читает старый файл', async () => {
    const old = new Dexie('upgrade');
    old.version(1).stores({
      profile: 'id', foods: 'id, barcode, origin', foodLogs: 'id, dayKey',
      weights: 'id, dayKey', settings: 'id, &key', errorLog: 'id, time',
    });
    await old.table('settings').add({ id: '1', userId: 'local', createdAt: 1, updatedAt: 1, deletedAt: null, version: 1, key: 'demo', value: 'цело' });
    old.close();
    const db = new AppDb('upgrade');
    expect(await getSetting(db, 'demo')).toBe('цело');
    expect(await db.norms.count()).toBe(0);

    const file = JSON.parse((await createBackup(db, 't')).text);
    delete file.tables.norms;
    file.schemaVersion = 1;
    await setSetting(db, 'demo', 'другое');
    await restoreBackup(db, parseBackup(JSON.stringify(file)));
    expect(await getSetting(db, 'demo')).toBe('цело');
  });
});
