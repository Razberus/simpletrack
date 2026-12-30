import { useCallback, useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { deleteFood, findFoods } from '../db/foods';
import { outdatedLogs } from '../db/logs';
import type { Food, FoodLog } from '../db/types';
import { RecalcDialog } from './RecalcDialog';
import type { Draft } from '../platform/drafts';
import { FoodForm } from './FoodForm';
import { NutrientTable } from './NutrientTable';

type View = { name: 'list' } | { name: 'card'; food: Food } | { name: 'form'; food?: Food; draft?: Draft } | { name: 'recalc'; food: Food; logs: FoodLog[] };

export function FoodsSection({ active, resume }: { active: boolean; resume?: Draft }) {
  const [view, setView] = useState<View>({ name: 'list' });
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<Food[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');

  const fail = useCallback(async (error: unknown) => setMessage(await reportError(db, error, __APP_VERSION__)), []);

  useEffect(() => {
    if (!query.trim()) return setFoods([]);
    findFoods(db, query).then((all) => setFoods(all.slice(0, 50))).catch(fail);
  }, [query, view, active, fail]);

  const open = (next: View) => {
    setView(next);
    setConfirm(false);
    setMessage('');
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (resume?.kind !== 'food') return;
    db.foods.get(resume.foodId ?? '')
      .then((food) => open({ name: 'form', food, draft: resume }))
      .catch(fail);
  }, [resume]);

  if (view.name === 'form') {
    const done = async (saved?: Food) => {
      const food = saved ?? view.food;
      if (!food) return open({ name: 'list' });
      // После исправления продукта, который уже есть в дневнике, спрашиваем о пересчёте.
      const logs = saved && view.food ? await outdatedLogs(db, saved, view.food) : [];
      open(logs.length > 0 ? { name: 'recalc', food, logs } : { name: 'card', food });
    };
    return <FoodForm food={view.food} draft={view.draft} onDone={(saved) => void done(saved).catch(fail)} />;
  }

  if (view.name === 'recalc') {
    const { food, logs } = view;
    return <RecalcDialog logs={logs} onDone={() => open({ name: 'card', food })} />;
  }

  if (view.name === 'card') {
    const { food } = view;
    const remove = () => deleteFood(db, food).then(() => open({ name: 'list' })).catch(fail);
    return (
      <section>
        <h2>{food.name}</h2>
        <p>{food.brand}</p>
        <NutrientTable head="на 100 г" values={food} />
        {food.servings.map((s) => <p key={s.id}>{s.name} — {s.grams} г</p>)}
        {food.barcode && <p>Штрих-код: {food.barcode}</p>}
        <p><small>Источник: {food.source}</small></p>
        {food.origin === 'own' && (
          <>
            <button type="button" onClick={() => open({ name: 'form', food })}>Изменить</button>
            {confirm ? (
              <button type="button" className="danger" onClick={() => void remove()}>Да, удалить</button>
            ) : (
              <button type="button" className="secondary" onClick={() => setConfirm(true)}>Удалить</button>
            )}
          </>
        )}
        <button type="button" className="secondary" onClick={() => open({ name: 'list' })}>Назад к списку</button>
        <p role="status">{message}</p>
      </section>
    );
  }

  return (
    <section>
      <button type="button" onClick={() => open({ name: 'form' })}>Добавить продукт</button>
      <label>
        Поиск
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {foods.length === 0 && <p>{query.trim() ? 'Ничего не найдено' : 'Начните писать название'}</p>}
      {foods.map((food) => (
        <button type="button" key={food.id} className="item" onClick={() => open({ name: 'card', food })}>
          <span>{food.name}{food.brand ? ` · ${food.brand}` : ''}</span>
          <small>{food.calories} ккал</small>
        </button>
      ))}
      <p role="status">{message}</p>
    </section>
  );
}
