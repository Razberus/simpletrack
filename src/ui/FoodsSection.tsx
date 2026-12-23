import { useCallback, useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { deleteFood, findFoods } from '../db/foods';
import type { Food } from '../db/types';
import { FoodForm } from './FoodForm';

type View = { name: 'list' } | { name: 'card'; food: Food } | { name: 'form'; food?: Food };

export function FoodsSection() {
  const [view, setView] = useState<View>({ name: 'list' });
  const [query, setQuery] = useState('');
  const [foods, setFoods] = useState<Food[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');

  const fail = useCallback(async (error: unknown) => setMessage(await reportError(db, error, __APP_VERSION__)), []);

  useEffect(() => {
    findFoods(db, query).then(setFoods).catch(fail);
  }, [query, view, fail]);

  const open = (next: View) => {
    setView(next);
    setConfirm(false);
    setMessage('');
    window.scrollTo({ top: 0 });
  };

  if (view.name === 'form') {
    return <FoodForm food={view.food} onDone={(saved) => {
      const food = saved ?? view.food;
      open(food ? { name: 'card', food } : { name: 'list' });
    }} />;
  }

  if (view.name === 'card') {
    const { food } = view;
    const remove = () => deleteFood(db, food).then(() => open({ name: 'list' })).catch(fail);
    return (
      <section>
        <h2>{food.name}</h2>
        <p>{food.brand}</p>
        <p className="big">{food.calories} ккал</p>
        <p>на 100 г<br />Белки {food.protein} г · Жиры {food.fat} г · Углеводы {food.carbs} г<br />Клетчатка: {food.fiber === undefined ? 'не указана' : `${food.fiber} г`}</p>
        {food.servings.map((s) => <p key={s.id}>{s.name} — {s.grams} г</p>)}
        {food.barcode && <p>Штрих-код: {food.barcode}</p>}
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
      {foods.length === 0 && <p>{query ? 'Ничего не найдено' : 'Продуктов пока нет'}</p>}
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
