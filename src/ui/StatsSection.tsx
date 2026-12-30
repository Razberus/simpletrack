import { useCallback, useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { listNorms, normFor } from '../db/norms';
import type { DayNorm, FoodLog, Weight } from '../db/types';
import { deleteWeight, ensureStartWeight, listWeights } from '../db/weights';
import { dayKeyToDate, daysBetween, formatDay, toDayKey } from '../domain/dates';
import { average, history, lastDays } from '../domain/history';
import { one } from '../domain/portion';
import { useDayChange } from './useDayChange';

const short = (key: string) => dayKeyToDate(key).slice(0, 5);
const kcal = (v: number) => Math.round(v).toLocaleString('ru');

export function StatsSection({ active }: { active: boolean }) {
  const [period, setPeriod] = useState(7);
  const [today, setToday] = useState(() => toDayKey(new Date()));
  const [logs, setLogs] = useState<FoodLog[]>([]);
  const [norms, setNorms] = useState<DayNorm[]>([]);
  const [weights, setWeights] = useState<Weight[]>([]);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const now = toDayKey(new Date());
      setToday(now);
      setLogs(await db.foodLogs.where('dayKey').between(lastDays(now, 30)[0]!, now, true, true).toArray());
      setNorms(await listNorms(db));
      await ensureStartWeight(db);
      setWeights(await listWeights(db));
    } catch (error) {
      setMessage(await reportError(db, error, __APP_VERSION__));
    }
  }, []);

  useEffect(() => {
    if (active) void load();
  }, [active, load]);

  useDayChange(today, load);

  const act = async (work: () => Promise<void>) => {
    try {
      setMessage('');
      await work();
      await load();
    } catch (error) {
      setMessage(await reportError(db, error, __APP_VERSION__));
    }
  };

  const keys = lastDays(today, period);
  const days = history(logs, keys);
  const mean = average(days);
  const top = Math.max(1, ...days.map((d) => Math.max(d.total.calories, normFor(norms, d.dayKey)?.calories ?? 0)));

  const points = weights;
  const first = points[0]?.dayKey ?? today;
  const span = Math.max(1, daysBetween(first, points[points.length - 1]?.dayKey ?? today));
  const low = Math.min(...points.map((w) => w.weight)) - 0.5;
  const high = Math.max(...points.map((w) => w.weight)) + 0.5;
  const x = (key: string) => 10 + (daysBetween(first, key) / span) * 280;
  const y = (weight: number) => 130 - ((weight - low) / (high - low)) * 120;

  return (
    <section>
      <h2>Статистика</h2>
      {[7, 30].map((n) => (
        <button key={n} type="button" className={period === n ? '' : 'secondary'} onClick={() => setPeriod(n)}>{n} дней</button>
      ))}

      <h3>Калории и БЖУ</h3>
      {mean ? (
        <p>
          В среднем за день: <b>{kcal(mean.calories)} ккал</b>, Б {one(mean.protein)}, Ж {one(mean.fat)}, У {one(mean.carbs)}.
          Дней с записями: {mean.days} из {period}.
        </p>
      ) : (
        <p>За эти дни записей нет.</p>
      )}
      {[...days].reverse().map((d) => {
        const norm = normFor(norms, d.dayKey);
        const over = norm !== undefined && d.total.calories > norm.calories;
        return (
          <div key={d.dayKey} className="day">
            <div>
              {formatDay(d.dayKey)}: {kcal(d.total.calories)}{norm ? ` из ${kcal(norm.calories)}` : ''} ккал{over ? ' (больше нормы)' : ''}
            </div>
            <div className="bar"><span className={over ? 'over' : ''} style={{ width: `${(d.total.calories / top) * 100}%` }} /></div>
            {d.count > 0 && <small>Б {one(d.total.protein)} · Ж {one(d.total.fat)} · У {one(d.total.carbs)}</small>}
          </div>
        );
      })}

      <h3>Вес за всё время</h3>
      <p><small>Записывается в «Дневнике» раз в неделю.</small></p>
      {message && <p role="alert">{message}</p>}

      {points.length > 0 ? (
        <>
          <svg viewBox="0 0 300 140" className="chart" role="img" aria-label="График веса">
            <polyline points={points.map((w) => `${x(w.dayKey)},${y(w.weight)}`).join(' ')} />
            {points.map((w) => <circle key={w.id} cx={x(w.dayKey)} cy={y(w.weight)} r="4" />)}
          </svg>
          <p><small>{short(first)} — {short(points[points.length - 1]!.dayKey)}, от {one(low + 0.5)} до {one(high - 0.5)} кг</small></p>
          {[...points].reverse().map((w) => (
            <div key={w.id} className="weight">
              <span>{formatDay(w.dayKey)}: {one(w.weight)} кг</span>
              <button type="button" className="secondary" onClick={() => void act(() => deleteWeight(db, w))}>Удалить</button>
            </div>
          ))}
        </>
      ) : (
        <p>Вес пока не записан.</p>
      )}
    </section>
  );
}
