import { useState } from 'react';
import { readDraft, writeDraft, type Draft } from '../platform/drafts';
import { readSession, writeSession } from '../platform/session';
import { Dialog } from './Dialog';
import { guard } from './unsaved';
import { DataSection } from './DataSection';
import { DiarySection } from './DiarySection';
import { FoodsSection } from './FoodsSection';
import { ProfileSection } from './ProfileSection';
import { StatsSection } from './StatsSection';
import { Updates } from './Updates';

type Tab = 'diary' | 'foods' | 'stats' | 'data';

export function App() {
  // Меняется после восстановления из файла, чтобы анкета перечиталась.
  const [dataRevision, setDataRevision] = useState(0);
  const [tab, setTab] = useState<Tab>(() => (readSession('tab') as Tab | undefined) ?? 'diary');
  // Черновик, оставшийся с прошлого раза, и его восстановление.
  const [left, setLeft] = useState(readDraft);
  const [resume, setResume] = useState<Draft>();
  // Вкладка, на которую хотят уйти из изменённой формы.
  const [wanted, setWanted] = useState<Tab>();

  const show = (next: Tab) => {
    writeSession('tab', next);
    setTab(next);
    setWanted(undefined);
  };
  const go = (next: Tab) => (guard.current && next !== tab ? setWanted(next) : show(next));
  const saveAndGo = async (next: Tab) => {
    if (await guard.current?.save()) show(next);
    else setWanted(undefined);
  };
  return (
    <main>
      <h1>SimpleTrack</h1>
      <Updates />
      <nav>
        <button type="button" className={tab === 'diary' ? 'active' : ''} onClick={() => go('diary')}>Дневник</button>
        <button type="button" className={tab === 'foods' ? 'active' : ''} onClick={() => go('foods')}>Продукты</button>
        <button type="button" className={tab === 'stats' ? 'active' : ''} onClick={() => go('stats')}>Статистика</button>
        <button type="button" className={tab === 'data' ? 'active' : ''} onClick={() => go('data')}>Данные и профиль</button>
      </nav>
      {/* Вкладки только прячутся, чтобы введённое не пропадало. */}
      <div className="tab" hidden={tab !== 'diary'}>
        <DiarySection key={dataRevision} active={tab === 'diary'} resume={resume} />
      </div>
      <div className="tab" hidden={tab !== 'foods'}>
        <FoodsSection key={dataRevision} active={tab === 'foods'} resume={resume} />
      </div>
      <div className="tab" hidden={tab !== 'stats'}>
        <StatsSection key={dataRevision} active={tab === 'stats'} />
      </div>
      <div className="tab" hidden={tab !== 'data'}>
        <ProfileSection key={dataRevision} resume={resume} />
        <DataSection active={tab === 'data'} onRestored={() => { setResume(undefined); setDataRevision((n) => n + 1); }} />
      </div>
      {wanted && (
        <Dialog title="Изменения не сохранены">
          <button type="button" onClick={() => void saveAndGo(wanted)}>Сохранить</button>
          <button type="button" className="secondary" onClick={() => { guard.current?.discard(); show(wanted); }}>Не сохранять</button>
          <button type="button" className="secondary" onClick={() => setWanted(undefined)}>Остаться</button>
        </Dialog>
      )}
      {left && (
        <Dialog title={{ profile: 'Анкета изменена, но не сохранена', food: 'Продукт не сохранён', add: 'Запись в дневник не добавлена', edit: 'Запись в дневнике изменена, но не сохранена' }[left.kind]}>
          <button type="button" onClick={() => { setResume(left); show(({ profile: 'data', food: 'foods', add: 'diary', edit: 'diary' } as const)[left.kind]); setLeft(undefined); }}>
            Продолжить редактирование
          </button>
          <button type="button" className="secondary" onClick={() => { writeDraft(null); setLeft(undefined); }}>
            Удалить изменения
          </button>
        </Dialog>
      )}
      <footer>Версия {__APP_VERSION__}</footer>
    </main>
  );
}
