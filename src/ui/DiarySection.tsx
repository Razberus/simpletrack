import { useCallback, useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { MEALS, dayLogs } from '../db/logs';
import { getProfile } from '../db/profile';
import type { FoodLog, Nutrients } from '../db/types';
import { formatDay, fullYears, toDayKey } from '../domain/dates';
import { calculateNorm } from '../domain/norm';
import { one, scale, sumLogs } from '../domain/portion';
import { AddEntry } from './AddEntry';
import { NutrientTable } from './NutrientTable';

export function DiarySection({ active }: { active: boolean }) {
  const [day, setDay] = useState(() => toDayKey(new Date()));
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [norm, setNorm] = useState<Nutrients>();
  const [adding, setAdding] = useState<(typeof MEALS)[number]>();
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const today = toDayKey(new Date());
      setDay(today);
      setLogs(await dayLogs(db, today));
      const p = await getProfile(db);
      setNorm(p && (p.manualNorm ?? calculateNorm({ ...p, age: fullYears(p.birthDate, today) })));
    } catch (error) {
      setMessage(await reportError(db, error, __APP_VERSION__));
    }
  }, []);

  useEffect(() => {
    if (active) void load();
    // После полуночи приложение из фона должно показать новый день.
    const onShow = () => void (document.visibilityState === 'visible' && load());
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [active, load]);

  if (adding) {
    return (
      <AddEntry dayKey={day} mealType={adding[0]} title={adding[1]} onDone={() => {
        setAdding(undefined);
        window.scrollTo({ top: 0 });
        void load();
      }} />
    );
  }

  const total = sumLogs(logs);

  return (
    <section>
      <h2>Сегодня, {formatDay(day)}</h2>
      <NutrientTable head="Съедено" values={total} norm={norm} />
      {total.fiberMissing > 0 && (
        <p className="warning">Клетчатка посчитана не полностью: записей без неё — {total.fiberMissing}.</p>
      )}
      {!norm && <p>Заполните анкету во вкладке «Данные и профиль», чтобы видеть норму.</p>}
      {MEALS.map((meal) => {
        const own = logs.filter((l) => l.mealType === meal[0]);
        return (
          <div key={meal[0]} className="meal">
            <h3>{meal[1]}{own.length > 0 && ` — ${Math.round(sumLogs(own).calories)} ккал`}</h3>
            {own.map((log) => (
              <p key={log.id} className="entry">
                <span>
                  {log.snapshot.name}
                  <small>{log.servingName ? `${one(log.amount)} × ${log.servingName}, ` : ''}{one(log.grams)} г</small>
                </span>
                <span>{Math.round(scale(log.snapshot, log.grams).calories)} ккал</span>
              </p>
            ))}
            <button type="button" className="secondary" onClick={() => { setAdding(meal); window.scrollTo({ top: 0 }); }}>
              Добавить: {meal[1].toLowerCase()}
            </button>
          </div>
        );
      })}
      <p role="status">{message}</p>
    </section>
  );
}
