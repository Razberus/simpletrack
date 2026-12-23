import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { MEALS, deleteLog, toGrams, updateLog, type Portion } from '../db/logs';
import type { FoodLog } from '../db/types';
import { AppError } from '../domain/errors';
import { one, scale } from '../domain/portion';
import { NutrientTable } from './NutrientTable';

export function EditEntry({ log, onDone }: { log: FoodLog; onDone: () => void }) {
  const saved: Portion | null = log.servingName && log.servingGrams ? { name: log.servingName, grams: log.servingGrams } : null;
  const [portions, setPortions] = useState<Portion[]>(saved ? [saved] : []);
  const [unit, setUnit] = useState(saved?.name ?? '');
  const [amount, setAmount] = useState(String(log.amount));
  const [meal, setMeal] = useState(log.mealType);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');

  const fail = async (error: unknown) =>
    setMessage(error instanceof AppError ? error.message : await reportError(db, error, __APP_VERSION__));

  useEffect(() => {
    db.foods.get(log.foodId).then((food) => {
      const extra = food?.servings.filter((s) => s.name !== saved?.name) ?? [];
      setPortions([...(saved ? [saved] : []), ...extra]);
    }).catch(fail);
  }, [log.foodId]);

  const serving = portions.find((p) => p.name === unit) ?? null;
  let preview;
  try {
    preview = scale(log.snapshot, toGrams(amount, serving).grams);
  } catch {
    // Количество введено не до конца.
  }

  return (
    <section>
      <h2>{log.snapshot.name}</h2>
      <label>
        Приём пищи
        <select value={meal} onChange={(e) => setMeal(e.target.value as FoodLog['mealType'])}>
          {MEALS.map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select>
      </label>
      {portions.length > 0 && (
        <label>
          Чем измеряем
          <select value={unit} onChange={(e) => { setUnit(e.target.value); setAmount(e.target.value ? '1' : ''); }}>
            {portions.map((p) => <option key={p.name} value={p.name}>{p.name} ({one(p.grams)} г)</option>)}
            <option value="">Граммы</option>
          </select>
        </label>
      )}
      <label>
        {serving ? 'Сколько порций' : 'Сколько граммов'}
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      {preview && <NutrientTable head="В вашей порции" values={preview} missing={log.snapshot.fiber === undefined} />}
      <p role="status">{message}</p>
      <button type="button" onClick={() => void updateLog(db, log, { mealType: meal, amount, serving }).then(onDone).catch(fail)}>
        Сохранить изменения
      </button>
      {confirm ? (
        <button type="button" className="danger" onClick={() => void deleteLog(db, log).then(onDone).catch(fail)}>Да, удалить запись</button>
      ) : (
        <button type="button" className="secondary" onClick={() => setConfirm(true)}>Удалить запись</button>
      )}
      <button type="button" className="secondary" onClick={onDone}>Отмена</button>
    </section>
  );
}
