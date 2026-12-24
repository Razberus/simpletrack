import { toDayKey } from '../domain/dates';
import { AppError } from '../domain/errors';
import { SCHEMA_VERSION, type AppDb } from './db';
import { ERROR_LIMIT } from './errorLog';
import { setSetting } from './settings';
import type { ErrorEntry, Setting } from './types';
import { checkIntegrity, tableChecks } from './validate';

export interface Backup {
  app: 'simpletrack';
  schemaVersion: number;
  appVersion: string;
  exportedAt: number;
  tables: Record<string, unknown[]>;
}

export async function createBackup(
  db: AppDb,
  appVersion: string,
  now = new Date(),
): Promise<{ name: string; text: string; exportedAt: number }> {
  const exportedAt = now.getTime();
  const tables: Record<string, unknown[]> = await db.transaction('r', db.tables, async () =>
    Object.fromEntries(await Promise.all(db.tables.map(async (t) => [t.name, await t.toArray()] as const))),
  );
  // Отметка об этом сохранении попадает в файл, а в базу пишется только после выгрузки.
  tables.settings = withExportMark(tables.settings as Setting[], exportedAt);
  const backup: Backup = { app: 'simpletrack', schemaVersion: SCHEMA_VERSION, appVersion, exportedAt, tables };
  return { name: `simpletrack-${toDayKey(now)}.json`, text: JSON.stringify(backup), exportedAt };
}

function withExportMark(settings: Setting[], value: number): Setting[] {
  const key = 'lastExportAt';
  const old = settings.find((s) => s.key === key);
  const mark: Setting = old
    ? { ...old, value, updatedAt: value, version: old.version + 1 }
    : { id: crypto.randomUUID(), userId: 'local', createdAt: value, updatedAt: value, deletedAt: null, version: 1, key, value };
  return [...settings.filter((s) => s.key !== key), mark];
}

/** Вызывается после того, как файл отдан браузеру на сохранение. */
export const markExported = (db: AppDb, exportedAt: number): Promise<void> => setSetting(db, 'lastExportAt', exportedAt);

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
  // 8,64e15 мс: предел даты в JavaScript.
  if (typeof data.exportedAt !== 'number' || !(data.exportedAt > 0 && data.exportedAt <= 8.64e15)) {
    throw new AppError('IMPORT_INVALID', 'Файл повреждён: неверная дата сохранения');
  }
  for (const [name, check] of Object.entries(tableChecks)) check(data.tables[name], name);
  const backup = data as Backup;
  checkIntegrity(backup.tables);
  // Журнал ошибок хранит только последние записи, лишние из файла не переносятся.
  backup.tables.errorLog = (backup.tables.errorLog as ErrorEntry[]).sort((a, b) => a.time - b.time).slice(-ERROR_LIMIT);
  return backup;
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
