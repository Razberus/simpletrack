import { useCallback, useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { MEALS, dayLogs } from '../db/logs';
import { listNorms, normFor, syncNorm } from '../db/norms';
import type { DayNorm, FoodLog } from '../db/types';
import { formatDay, shiftDay, toDayKey } from '../domain/dates';
import { ACTIVITY, GOAL } from '../domain/norm';
import { one, scale, sumLogs } from '../domain/portion';
import { readSession, writeSession } from '../platform/session';
import { AddEntry } from './AddEntry';
import { EditEntry } from './EditEntry';
import { NutrientTable } from './NutrientTable';

export function DiarySection({ active }: { active: boolean }) {
  // Пустой выбор означает «сегодня».
  const [picked, setPicked] = useState(() => readSession('diaryDay'));
  const [today, setToday] = useState(() => toDayKey(new Date()));
  const [editing, setEditing] = useState<FoodLog>();
  const day = picked ?? today;
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [norm, setNorm] = useState<DayNorm>();
  const [adding, setAdding] = useState<(typeof MEALS)[number]>();
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const today = toDayKey(new Date());
      setToday(today);
      await syncNorm(db, today);
      setLogs(await dayLogs(db, picked ?? today));
      setNorm(normFor(await listNorms(db), picked ?? today));
    } catch (error) {
      setMessage(await reportError(db, error, __APP_VERSION__));
    }
  }, [picked]);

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

  if (editing) {
    return (
      <EditEntry log={editing} onDone={() => {
        setEditing(undefined);
        window.scrollTo({ top: 0 });
        void load();
      }} />
    );
  }

  const total = sumLogs(logs);
  const pick = (key: string | undefined) => {
    writeSession('diaryDay', key);
    setPicked(key);
  };
  const go = (key: string) => pick(key >= today ? undefined : key);

  return (
    <section>
      <h2>{day === today ? 'Сегодня, ' : ''}{formatDay(day)}</h2>
      <div className="days">
        <button type="button" className="secondary" aria-label="Предыдущий день" onClick={() => go(shiftDay(day, -1))}>◀</button>
        <input type="date" aria-label="Дата" value={day} max={today} onChange={(e) => e.target.value && go(e.target.value)} />
        <button type="button" className="secondary" aria-label="Следующий день" disabled={day === today} onClick={() => go(shiftDay(day, 1))}>▶</button>
      </div>
      {day !== today && <button type="button" onClick={() => pick(undefined)}>Вернуться к сегодня</button>}
      <NutrientTable head="Съедено" values={total} norm={norm} goal={norm?.goal} />
      {norm && (
        <p>
          Цель: {GOAL[norm.goal].label.toLowerCase()} · активность: {ACTIVITY[norm.activity].label.split(':')[0]!.toLowerCase()}
          {norm.manual && ' · норма задана вручную'}
        </p>
      )}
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
              <button type="button" key={log.id} className="item" onClick={() => { setEditing(log); window.scrollTo({ top: 0 }); }}>
                <span>
                  {log.snapshot.name}
                  <small className="portion">{log.servingName ? `${one(log.amount)} × ${log.servingName}, ` : ''}{one(log.grams)} г</small>
                </span>
                <span>{Math.round(scale(log.snapshot, log.grams).calories)} ккал</span>
              </button>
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
