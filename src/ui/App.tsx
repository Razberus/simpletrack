import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { DataSection } from './DataSection';
import { ProfileSection } from './ProfileSection';

export function App() {
  // Меняется после восстановления из файла, чтобы анкета перечиталась.
  const [dataRevision, setDataRevision] = useState(0);
  // Пока человек ничего не вводил, обновление ставится само.
  const typed = useRef(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const onInput = () => (typed.current = true);
    document.addEventListener('input', onInput, true);
    if (!('serviceWorker' in navigator)) return () => document.removeEventListener('input', onInput, true);
    let registration: ServiceWorkerRegistration | undefined;
    const check = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        // Ошибка проверки не мешает работе: проверим при следующем открытии.
        registration?.update().catch(() => undefined);
      }
    };
    void navigator.serviceWorker.ready.then((value) => {
      registration = value;
      check();
    });
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      document.removeEventListener('input', onInput, true);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, []);

  useEffect(() => {
    if (needRefresh && !typed.current) void updateServiceWorker(true);
  }, [needRefresh, updateServiceWorker]);

  return (
    <main>
      <h1>SimpleTrack</h1>
      {needRefresh && (
        <div className="warning">
          Вышла новая версия приложения.
          <button type="button" onClick={() => void updateServiceWorker(true)}>
            Установить обновление
          </button>
        </div>
      )}
      <ProfileSection key={dataRevision} />
      <DataSection onRestored={() => setDataRevision((n) => n + 1)} />
      <footer>Версия {__APP_VERSION__}</footer>
    </main>
  );
}
