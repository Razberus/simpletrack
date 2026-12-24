import { AppError } from '../domain/errors';
import type { AppDb } from './db';

export const ERROR_LIMIT = 200;

/** Записывает ошибку в журнал и возвращает текст для пользователя. */
export async function reportError(db: AppDb, error: unknown, appVersion: string): Promise<string> {
  const known = error instanceof AppError;
  const code = known ? error.code : 'UNEXPECTED';
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  try {
    await db.errorLog.add({ id: crypto.randomUUID(), time: Date.now(), code, message, appVersion });
    const extra = (await db.errorLog.count()) - ERROR_LIMIT;
    if (extra > 0) await db.errorLog.orderBy('time').limit(extra).delete();
  } catch {
    // Журнал недоступен: пользователь всё равно увидит сообщение с кодом.
    return `${known ? error.message : 'Что-то пошло не так'} (код ${code}, в журнал не записано)`;
  }
  return `${known ? error.message : 'Что-то пошло не так'} (код ${code})`;
}
