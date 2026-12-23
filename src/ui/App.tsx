import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { DataSection } from './DataSection';
import { ProfileSection } from './ProfileSection';

export function App() {
  // Меняется после восстановления из файла, чтобы анкета перечиталась.
  const [dataRevision, setDataRevision] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: () => setFailed(true),
  });

  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      setFailed(true);
      return;
    }
    let registration: ServiceWorkerRegistration | undefined;
    navigator.serviceWorker.ready.then((value) => {
      registration = value;
      setReady(true);
    });
    const checkForUpdate = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        // Ошибка проверки не мешает работе: проверим при следующем открытии.
        registration?.update().catch(() => undefined);
      }
    };
    document.addEventListener('visibilitychange', checkForUpdate);
    return () => document.removeEventListener('visibilitychange', checkForUpdate);
  }, []);

  return (
    <main>
      <h1>SimpleTrack</h1>
      <p>Личный дневник питания</p>
      <p className="status">
        {failed
          ? 'Работа без интернета недоступна в этом браузере'
          : ready
            ? '✓ Готово к работе без интернета'
            : 'Подготовка к работе без интернета…'}
      </p>
      {needRefresh && (
        <button type="button" onClick={() => void updateServiceWorker(true)}>
          Обновить
        </button>
      )}
      <ProfileSection key={dataRevision} />
      <DataSection onRestored={() => setDataRevision((n) => n + 1)} />
      <footer>Версия {__APP_VERSION__}</footer>
    </main>
  );
}
