import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { syncBaseFoods } from '../db/base';
import { createBackup, markExported, parseBackup, restoreBackup, type Backup } from '../db/backup';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { getSetting, setSetting } from '../db/settings';
import { EXPORT_REMINDER_MS, formatDateTime } from '../domain/dates';
import { readTextFile, saveTextFile } from '../platform/files';
import { requestPersistentStorage } from '../platform/storage';

async function loadInfo() {
  if ((await getSetting(db, 'firstRunAt')) === undefined) await setSetting(db, 'firstRunAt', Date.now());
  const lastExport = await getSetting(db, 'lastExportAt');
  const since = Number(lastExport ?? (await getSetting(db, 'firstRunAt')));
  return {
    lastExport: lastExport === undefined ? null : Number(lastExport),
    remind: Date.now() - since >= EXPORT_REMINDER_MS,
    foods: await db.foods.filter((f) => f.deletedAt === null).count(),
    logs: await db.foodLogs.filter((l) => l.deletedAt === null).count(),
    weights: await db.weights.filter((w) => w.deletedAt === null).count(),
    errors: await db.errorLog.count(),
  };
}

export function DataSection({ active, onRestored }: { active: boolean; onRestored: () => void }) {
  const [info, setInfo] = useState<Awaited<ReturnType<typeof loadInfo>>>();
  const [persisted, setPersisted] = useState<boolean>();
  const [pending, setPending] = useState<Backup>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [dbError, setDbError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => setInfo(await loadInfo()), []);
  const fail = useCallback(async (error: unknown) => {
    setMessage(await reportError(db, error, __APP_VERSION__));
  }, []);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      await fail(error);
    }
    await refresh().catch(fail);
    setBusy(false);
  };

  useEffect(() => {
    // Если база не открылась, ничего не стираем, только показываем код.
    db.open()
      .then(refresh)
      .catch((error: Error) => setDbError(error.name));
    requestPersistentStorage().then(setPersisted).catch(fail);
    const onError = (e: ErrorEvent) => void fail(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => void fail(e.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [refresh, fail]);

  // Счётчики обновляются при каждом открытии вкладки.
  useEffect(() => {
    if (active) refresh().catch(fail);
  }, [active, refresh, fail]);

  const save = () =>
    run(async () => {
      const file = await createBackup(db, __APP_VERSION__);
      saveTextFile(file.name, file.text);
      await markExported(db, file.exportedAt);
      setMessage(`Файл ${file.name} отправлен в «Загрузки»`);
    });

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setPending(undefined);
    void run(async () => setPending(parseBackup(await readTextFile(file)))).finally(() => (input.value = ''));
  };

  const restore = (backup: Backup) =>
    run(async () => {
      await restoreBackup(db, backup);
      // В старом файле может не быть стартовой базы или она может быть прежней.
      await syncBaseFoods(db);
      setPending(undefined);
      onRestored();
      setMessage('Данные восстановлены из файла');
    });

  if (dbError) return <p role="alert">Не удалось открыть хранилище (код {dbError}). Данные не удалялись.</p>;
  if (!info) return <p>Открываю хранилище…</p>;

  return (
    <section>
      <h2>Данные</h2>
      {info.remind && <p className="warning">Прошло больше 7 дней без сохранения в файл.</p>}
      <p>
        Продуктов: {info.foods} · Записей в дневнике: {info.logs} · Взвешиваний: {info.weights}
        <br />
        Ошибок в журнале: {info.errors}
        <br />
        Последнее сохранение: {info.lastExport === null ? 'ещё не было' : formatDateTime(info.lastExport)}
        <br />
        Защита от автоочистки: {persisted ? 'включена' : 'не включена'}
      </p>
      <button type="button" disabled={busy} onClick={() => void save()}>
        Сохранить в файл
      </button>
      <button type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
        Восстановить из файла
      </button>
      <input ref={fileInput} type="file" accept=".json,application/json" onChange={pick} hidden />
      {pending && (
        <div className="confirm">
          <p>Файл от {formatDateTime(pending.exportedAt)}. Все данные в приложении будут заменены.</p>
          <button type="button" disabled={busy} onClick={() => void save()}>
            Сначала сохранить текущие
          </button>
          <button type="button" disabled={busy} onClick={() => void restore(pending)}>
            Заменить всё
          </button>
          <button type="button" disabled={busy} onClick={() => setPending(undefined)}>
            Отмена
          </button>
        </div>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
