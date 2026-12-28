import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { findByBarcode, findFoods } from '../db/foods';
import { addLog, toGrams } from '../db/logs';
import type { Food, FoodLog } from '../db/types';
import { AppError } from '../domain/errors';
import { one, scale } from '../domain/portion';
import type { Draft } from '../platform/drafts';
import { useUnsaved } from './unsaved';
import { FoodForm } from './FoodForm';
import { NutrientTable } from './NutrientTable';
import { Scanner } from './Scanner';

interface Props { dayKey: string; mealType: FoodLog['mealType']; title: string; draft?: Draft; onDone: () => void }

export function AddEntry({ dayKey, mealType, title, draft, onDone }: Props) {
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<Food[]>([]);
  const [food, setFood] = useState<Food>();
  const [creating, setCreating] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [barcode, setBarcode] = useState<string>();
  const [servingId, setServingId] = useState('');
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const fail = async (error: unknown) =>
    setMessage(error instanceof AppError ? error.message : await reportError(db, error, __APP_VERSION__));

  useEffect(() => {
    if (!query.trim()) return setFoods([]);
    findFoods(db, query).then((all) => setFoods(all.slice(0, 50))).catch(fail);
  }, [query]);

  // Восстановление незаконченной записи.
  useEffect(() => {
    if (draft?.kind !== 'add') return;
    const values = draft.form as { servingId: string; amount: string };
    db.foods.get(draft.foodId ?? '').then((found) => {
      if (!found) return;
      setFood(found);
      setServingId(values.servingId);
      setAmount(values.amount);
    }).catch(fail);
  }, [draft]);

  const save = async (): Promise<boolean> => {
    if (!food) return false;
    setBusy(true);
    try {
      await addLog(db, { food, dayKey, mealType, amount, serving: food.servings.find((s) => s.id === servingId) ?? null });
      onDone();
      return true;
    } catch (error) {
      await fail(error);
      setBusy(false);
      return false;
    }
  };

  useUnsaved(food ? { kind: 'add', dayKey, mealType, foodId: food.id, form: { servingId, amount } } : null, { save, discard: onDone });

  const choose = (next: Food) => {
    setFood(next);
    setServingId(next.servings[0]?.id ?? '');
    setAmount(next.servings[0] ? '1' : '');
    setMessage('');
    window.scrollTo({ top: 0 });
  };

  const onCode = async (code: string) => {
    try {
      const found = await findByBarcode(db, code);
      setScanning(false);
      if (found) return choose(found);
      setBarcode(code);
      setCreating(true);
    } catch (error) {
      setScanning(false);
      await fail(error);
    }
  };

  if (scanning) {
    return <Scanner onCode={(code) => void onCode(code)} onClose={() => setScanning(false)} />;
  }

  if (creating) {
    return <FoodForm barcode={barcode} onDone={(saved) => { setCreating(false); setBarcode(undefined); if (saved) choose(saved); }} />;
  }

  if (!food) {
    return (
      <section>
        <h2>{title}: что добавить?</h2>
        <button type="button" onClick={() => { setMessage(''); setScanning(true); }}>Сканировать штрих-код</button>
        <label>
          Поиск
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {foods.length === 0 && <p>{query.trim() ? 'Ничего не найдено' : 'Начните писать название'}</p>}
        {foods.map((f) => (
          <button type="button" key={f.id} className="item" onClick={() => choose(f)}>
            <span>{f.name}{f.brand ? ` · ${f.brand}` : ''}</span>
            <small>{f.calories} ккал</small>
          </button>
        ))}
        <button type="button" onClick={() => setCreating(true)}>Создать новый продукт</button>
        <button type="button" className="secondary" onClick={onDone}>Отмена</button>
        <p role="status">{message}</p>
      </section>
    );
  }

  const serving = food.servings.find((s) => s.id === servingId) ?? null;
  let preview;
  try {
    preview = scale(food, toGrams(amount, serving).grams);
  } catch {
    // Количество ещё не введено.
  }

  return (
    <section>
      <h2>{food.name}</h2>
      <p>{title}</p>
      {food.servings.length > 0 && (
        <label>
          Чем измеряем
          <select value={servingId} onChange={(e) => { setServingId(e.target.value); setAmount(e.target.value ? '1' : ''); }}>
            {food.servings.map((s) => <option key={s.id} value={s.id}>{s.name} ({one(s.grams)} г)</option>)}
            <option value="">Граммы</option>
          </select>
        </label>
      )}
      <label>
        {serving ? 'Сколько порций' : 'Сколько граммов'}
        <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      {preview && <NutrientTable head="В вашей порции" values={preview} missing={food.fiber === undefined} />}
      <p role="status">{message}</p>
      <button type="button" disabled={busy} onClick={() => void save()}>Добавить в дневник</button>
      <button type="button" className="secondary" onClick={() => setFood(undefined)}>Другой продукт</button>
    </section>
  );
}
