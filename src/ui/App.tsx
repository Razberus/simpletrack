import { useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { DataSection } from './DataSection';
import { DiarySection } from './DiarySection';
import { FoodsSection } from './FoodsSection';
import { ProfileSection } from './ProfileSection';

export function App() {
  // Меняется после восстановления из файла, чтобы анкета перечиталась.
  const [dataRevision, setDataRevision] = useState(0);
  const [tab, setTab] = useState<'diary' | 'foods' | 'data'>('diary');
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
      <nav>
        <button type="button" className={tab === 'diary' ? 'active' : ''} onClick={() => setTab('diary')}>Дневник</button>
        <button type="button" className={tab === 'foods' ? 'active' : ''} onClick={() => setTab('foods')}>Продукты</button>
        <button type="button" className={tab === 'data' ? 'active' : ''} onClick={() => setTab('data')}>Данные и профиль</button>
      </nav>
      {/* Вкладки только прячутся, чтобы введённое не пропадало. */}
      <div className="tab" hidden={tab !== 'diary'}>
        <DiarySection key={dataRevision} active={tab === 'diary'} />
      </div>
      <div className="tab" hidden={tab !== 'foods'}>
        <FoodsSection key={dataRevision} active={tab === 'foods'} />
      </div>
      <div className="tab" hidden={tab !== 'data'}>
        <ProfileSection key={dataRevision} />
        <DataSection active={tab === 'data'} onRestored={() => setDataRevision((n) => n + 1)} />
      </div>
      <footer>Версия {__APP_VERSION__}</footer>
    </main>
  );
}
