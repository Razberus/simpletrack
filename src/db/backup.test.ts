import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { createBackup, markExported, parseBackup, restoreBackup } from './backup';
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

describe('целостность файла', () => {
  const base = { userId: 'local', createdAt: 1, updatedAt: 1, deletedAt: null, version: 1 };
  const food = {
    ...base, id: 'a', name: 'Тест', category: '', barcode: '1', calories: 100, protein: 10, fat: 10, carbs: 10,
    servings: [{ id: 's', name: '1 шт', grams: 50 }], origin: 'own', source: 'упаковка', searchText: 'тест',
  };
  const file = async (tables: Record<string, unknown[]>, extra: object = {}) => {
    const good = JSON.parse((await createBackup(db, 't')).text);
    return JSON.stringify({ ...good, ...extra, tables: { ...good.tables, ...tables } });
  };

  it('отклоняет нарушения правил', async () => {
    const profile = {
      ...base, id: 'p', sex: 'male', birthDate: '1990-01-01', heightCm: 180, weightKg: 80, targetWeightKg: 80,
      activity: 'min', goal: 'keep', macroPercent: { protein: 25, fat: 30, carbs: 45 }, manualNorm: null,
    };
    const bad: Record<string, unknown[]>[] = [
      { foods: [food, { ...food, id: 'b' }] },
      { foods: [{ ...food, protein: 60, fat: 50 }] },
      { foods: [{ ...food, fiber: 80 }] },
      { foods: [{ ...food, servings: [{ id: 's', name: '1 шт', grams: 0 }] }] },
      { profile: [profile, { ...profile, id: 'q' }] },
    ];
    for (const tables of bad) {
      const text = await file(tables);
      expect(() => parseBackup(text)).toThrow('повреждён');
    }
    const noDate = await file({}, { exportedAt: 'вчера' });
    expect(() => parseBackup(noDate)).toThrow('дата');
  });

  it('пропускает штрих-код удалённого продукта и обрезает журнал', async () => {
    const errorLog = Array.from({ length: 205 }, (_, i) => ({ id: `e${i}`, time: i, code: 'X', message: 'm', appVersion: 't' }));
    const parsed = parseBackup(await file({ foods: [food, { ...food, id: 'b', deletedAt: 2 }], errorLog }));
    expect(parsed.tables.errorLog).toHaveLength(200);
    expect(parsed.tables.errorLog![0]).toMatchObject({ time: 5 });
  });

  it('отмечает сохранение только после выгрузки', async () => {
    const { text, exportedAt } = await createBackup(db, 't');
    expect(await getSetting(db, 'lastExportAt')).toBeUndefined();
    await markExported(db, exportedAt);
    expect(await getSetting(db, 'lastExportAt')).toBe(exportedAt);
    await restoreBackup(db, parseBackup(text));
    expect(await getSetting(db, 'lastExportAt')).toBe(exportedAt);
  });
});
