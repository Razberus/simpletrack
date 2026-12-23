import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBackup, parseBackup, restoreBackup } from './backup';
import { AppDb } from './db';
import { reportError } from './errorLog';
import { getSetting, setSetting } from './settings';

let db: AppDb;
let n = 0;
beforeEach(() => {
  db = new AppDb(`test-${n++}`);
});

describe('экспорт и импорт', () => {
  it('восстанавливает данные из файла', async () => {
    await setSetting(db, 'demo', 'было');
    const { name, text } = await createBackup(db, 't', new Date(2026, 0, 5, 12));
    await setSetting(db, 'demo', 'стало');
    await reportError(db, new Error('x'), 't');
    await restoreBackup(db, parseBackup(text));
    expect(name).toBe('simpletrack-2026-01-05.json');
    expect(await getSetting(db, 'demo')).toBe('было');
    expect(await db.errorLog.count()).toBe(0);
  });

  it('отклоняет чужой, повреждённый и более новый файл', async () => {
    const good = JSON.parse((await createBackup(db, 't')).text);
    expect(() => parseBackup('привет')).toThrow('не файл');
    expect(() => parseBackup('null')).toThrow('не файл');
    expect(() => parseBackup(JSON.stringify({ ...good, schemaVersion: 99 }))).toThrow('новой');
    expect(() => parseBackup(JSON.stringify({ ...good, tables: { ...good.tables, weights: [{}] } }))).toThrow('повреждён');
  });

  it('не меняет данные, если запись не удалась', async () => {
    await setSetting(db, 'demo', 'цело');
    const backup = parseBackup((await createBackup(db, 't')).text);
    backup.tables.settings = [backup.tables.settings![0], backup.tables.settings![0]];
    await expect(restoreBackup(db, backup)).rejects.toThrow();
    expect(await getSetting(db, 'demo')).toBe('цело');
  });

  it('хранит не больше 200 ошибок', async () => {
    for (let i = 0; i < 205; i++) await reportError(db, new Error(String(i)), 't');
    expect(await db.errorLog.count()).toBe(200);
  });
});
