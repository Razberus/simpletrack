import { toDayKey } from '../domain/dates';
import { AppError } from '../domain/errors';
import { SCHEMA_VERSION, type AppDb } from './db';
import { setSetting } from './settings';
import { tableChecks } from './validate';

export interface Backup {
  app: 'simpletrack';
  schemaVersion: number;
  appVersion: string;
  exportedAt: number;
  tables: Record<string, unknown[]>;
}

export async function createBackup(db: AppDb, appVersion: string, now = new Date()): Promise<{ name: string; text: string }> {
  // Отметка ставится до выгрузки, чтобы попасть в сам файл.
  await setSetting(db, 'lastExportAt', now.getTime());
  const tables = await db.transaction('r', db.tables, async () =>
    Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const))),
  );
  const backup: Backup = { app: 'simpletrack', schemaVersion: SCHEMA_VERSION, appVersion, exportedAt: now.getTime(), tables };
  return { name: `simpletrack-${toDayKey(now)}.json`, text: JSON.stringify(backup) };
}

/** Проверяет файл целиком, ничего не меняя. */
export function parseBackup(text: string): Backup {
  let data: Partial<Backup> | null;
  try {
    data = JSON.parse(text) as Partial<Backup> | null;
  } catch {
    throw new AppError('IMPORT_NOT_JSON', 'Это не файл сохранения SimpleTrack');
  }
  if (data?.app !== 'simpletrack' || typeof data.tables !== 'object' || data.tables === null) {
    throw new AppError('IMPORT_NOT_OURS', 'Это не файл сохранения SimpleTrack');
  }
  if (typeof data.schemaVersion !== 'number' || data.schemaVersion < 1) {
    throw new AppError('IMPORT_INVALID', 'Файл повреждён: нет номера версии');
  }
  if (data.schemaVersion > SCHEMA_VERSION) {
    throw new AppError('IMPORT_NEWER', 'Файл создан более новой версией. Сначала обновите приложение');
  }
  // В файлах версии 1 ещё не было истории норм.
  if (data.schemaVersion === 1) (data.tables as Backup['tables']).norms = [];
  for (const [name, check] of Object.entries(tableChecks)) check(data.tables[name], name);
  return data as Backup;
}

/** Заменяет все данные одной транзакцией: при любой ошибке остаётся как было. */
export function restoreBackup(db: AppDb, backup: Backup): Promise<void> {
  return db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
      await table.bulkAdd(backup.tables[table.name] as never[]);
    }
  });
}
