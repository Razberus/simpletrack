import { useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { saveLogs } from '../db/logs';
import type { FoodLog } from '../db/types';
import { shiftDay, toDayKey } from '../domain/dates';
import { AppError } from '../domain/errors';
import { parseNumber } from '../domain/numbers';

export function RecalcDialog({ logs, onDone }: { logs: FoodLog[]; onDone: () => void }) {
  const [choice, setChoice] = useState<'none' | 'week' | 'custom' | 'all'>('week');
  const [days, setDays] = useState('14');
  const [message, setMessage] = useState('');

  let selected: FoodLog[] | undefined;
  try {
    if (choice === 'none') selected = [];
    else if (choice === 'all') selected = logs;
    else {
      const count = choice === 'week' ? 7 : Math.floor(parseNumber(days, 'Количество дней', { min: 1, max: 3650 }));
      const from = shiftDay(toDayKey(new Date()), 1 - count);
      selected = logs.filter((l) => l.dayKey >= from);
    }
  } catch {
    // Число дней ещё не введено.
  }

  const apply = async () => {
    try {
      if (!selected) throw new AppError('DAYS', 'Укажите количество дней');
      await saveLogs(db, selected);
      onDone();
    } catch (error) {
      setMessage(error instanceof AppError ? error.message : await reportError(db, error, __APP_VERSION__));
    }
  };

  const option = (value: typeof choice, label: string) => (
    <label className="check">
      <input type="radio" name="recalc" checked={choice === value} onChange={() => setChoice(value)} />
      {label}
    </label>
  );

  return (
    <section>
      <h2>Обновить цифры и в дневнике?</h2>
      <p>Продукт сохранён. Записей со старыми цифрами: {logs.length}.</p>
      {option('none', 'Не пересчитывать')}
      {option('week', 'За последние 7 дней')}
      {option('custom', 'За своё число дней')}
      {choice === 'custom' && (
        <label>Сколько дней<input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} /></label>
      )}
      {option('all', 'Все записи')}
      <p>Будет изменено записей: {selected ? selected.length : '—'}</p>
      <p role="status">{message}</p>
      <button type="button" onClick={() => void apply()}>Применить</button>
    </section>
  );
}
