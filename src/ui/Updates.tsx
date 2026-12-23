import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db } from '../db/db';
import { releasesSince, type Release } from '../domain/changelog';
import { readSeenVersion, writeSeenVersion } from '../platform/seenVersion';

/** Окно открывается, только если новая версия нашлась сразу после входа. */
const ENTRY_MS = 15_000;

function Notes({ releases }: { releases: Release[] }) {
  return (
    <ul>
      {releases.flatMap((r) => r.notes.map((note) => <li key={r.version + note}>{note}</li>))}
    </ul>
  );
}

export function Updates() {
  const enteredAt = useRef(Date.now());
  const typed = useRef(false);
  const [ask, setAsk] = useState(false);
  const [next, setNext] = useState<Release>();
  const [news, setNews] = useState<Release[]>([]);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Что нового — один раз после обновления.
  useEffect(() => {
    const seen = readSeenVersion();
    void (async () => {
      // Пустое приложение без отметки — это первая установка, а не обновление.
      const used = seen !== undefined || (await db.profile.count()) + (await db.foodLogs.count()) > 0;
      if (used) setNews(releasesSince(seen));
      else writeSeenVersion(__APP_VERSION__);
    })().catch(() => undefined);
  }, []);

  useEffect(() => {
    const onInput = () => (typed.current = true);
    document.addEventListener('input', onInput, true);
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      // Возврат из фона — тоже вход в приложение.
      enteredAt.current = Date.now();
      typed.current = false;
      // Ошибка проверки не мешает работе: проверим при следующем открытии.
      if (navigator.onLine) registration?.update().catch(() => undefined);
    };
    void navigator.serviceWorker?.ready.then((value) => {
      registration = value;
      if (navigator.onLine) value.update().catch(() => undefined);
    });
    document.addEventListener('visibilitychange', check);
    return () => {
      document.removeEventListener('input', onInput, true);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  useEffect(() => {
    if (!needRefresh) return;
    if (!typed.current && Date.now() - enteredAt.current < ENTRY_MS) setAsk(true);
    // Описание новой версии лежит на сайте; без сети окно будет без списка.
    fetch(`${import.meta.env.BASE_URL}version.json`, { cache: 'no-store' })
      .then((r) => r.json() as Promise<Release>)
      .then(setNext)
      .catch(() => undefined);
  }, [needRefresh]);

  const closeNews = () => {
    writeSeenVersion(__APP_VERSION__);
    setNews([]);
  };

  return (
    <>
      {needRefresh && !ask && (
        <button type="button" className="update" onClick={() => void updateServiceWorker(true)}>Обновить</button>
      )}
      {needRefresh && ask && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div>
            <h2>Вышла новая версия{next ? ` ${next.version}` : ''}</h2>
            {next && <Notes releases={[next]} />}
            <button type="button" onClick={() => void updateServiceWorker(true)}>Обновить</button>
            <button type="button" className="secondary" onClick={() => setAsk(false)}>Позже</button>
          </div>
        </div>
      )}
      {news.length > 0 && !(needRefresh && ask) && (
        <div className="overlay" role="dialog" aria-modal="true">
          <div>
            <h2>Приложение обновилось</h2>
            <p>Версия {__APP_VERSION__}. Что нового:</p>
            <Notes releases={news} />
            <button type="button" onClick={closeNews}>Понятно</button>
          </div>
        </div>
      )}
    </>
  );
}
