import { useState } from 'react';
import { DataSection } from './DataSection';
import { DiarySection } from './DiarySection';
import { FoodsSection } from './FoodsSection';
import { ProfileSection } from './ProfileSection';
import { Updates } from './Updates';

export function App() {
  // Меняется после восстановления из файла, чтобы анкета перечиталась.
  const [dataRevision, setDataRevision] = useState(0);
  const [tab, setTab] = useState<'diary' | 'foods' | 'data'>('diary');
  return (
    <main>
      <h1>SimpleTrack</h1>
      <Updates />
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
