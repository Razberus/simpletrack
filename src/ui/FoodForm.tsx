import { useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { saveFood } from '../db/foods';
import type { Food, Serving } from '../db/types';
import { AppError } from '../domain/errors';
import { caloriesSuspicious, macroCalories, parseNutrients } from '../domain/food';
import { parseNumber } from '../domain/numbers';

const CATEGORIES = ['Молочные', 'Мясо и рыба', 'Крупы и макароны', 'Хлеб и выпечка', 'Овощи и фрукты', 'Сладости', 'Напитки', 'Готовые блюда', 'Другое'];

export function FoodForm({ food, onDone }: { food?: Food; onDone: (saved?: Food) => void }) {
  const [form, setForm] = useState({
    name: food?.name ?? '', brand: food?.brand ?? '', barcode: food?.barcode ?? '',
    category: food?.category ?? 'Другое',
    calories: String(food?.calories ?? ''), protein: String(food?.protein ?? ''),
    fat: String(food?.fat ?? ''), carbs: String(food?.carbs ?? ''),
  });
  const [servings, setServings] = useState(
    (food?.servings ?? []).map((s: Serving) => ({ id: s.id, name: s.name, grams: String(s.grams) })),
  );
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  let warning = '';
  try {
    const n = parseNutrients(form);
    if (caloriesSuspicious(n)) warning = `По БЖУ выходит около ${Math.round(macroCalories(n))} ккал. Проверьте цифры на упаковке. Сохранить всё равно можно.`;
  } catch {
    // Пока поля заполнены не до конца, предупреждать не о чем.
  }

  const save = async () => {
    setBusy(true);
    try {
      const name = form.name.trim();
      if (!name) throw new AppError('FOOD_NAME', 'Укажите название');
      const saved = await saveFood(db, {
        name,
        brand: form.brand.trim() || undefined,
        barcode: form.barcode.trim() || undefined,
        category: form.category,
        ...parseNutrients(form),
        servings: servings.map((s) => {
          if (!s.name.trim()) throw new AppError('SERVING_NAME', 'Укажите название порции');
          return { id: s.id, name: s.name.trim(), grams: parseNumber(s.grams, 'Граммы порции', { min: 0.1, max: 5000 }) };
        }),
      }, food?.id);
      onDone(saved);
    } catch (error) {
      setMessage(error instanceof AppError ? error.message : await reportError(db, error, __APP_VERSION__));
      setBusy(false);
    }
  };

  const input = (key: keyof typeof form, label: string, mode: 'text' | 'decimal' | 'numeric' = 'text') => (
    <label>
      {label}
      <input inputMode={mode} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  const setServing = (id: string, key: 'name' | 'grams', value: string) =>
    setServings(servings.map((s) => (s.id === id ? { ...s, [key]: value } : s)));

  return (
    <section>
      <h2>{food ? 'Изменить продукт' : 'Новый продукт'}</h2>
      {input('name', 'Название')}
      {input('brand', 'Производитель (можно не заполнять)')}
      <label>
        Категория
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <h3>На 100 г</h3>
      {input('calories', 'Калории, ккал', 'decimal')}
      {input('protein', 'Белки, г', 'decimal')}
      {input('fat', 'Жиры, г', 'decimal')}
      {input('carbs', 'Углеводы, г', 'decimal')}
      {warning && <p className="warning">{warning}</p>}
      <h3>Порции (можно не заполнять)</h3>
      {servings.map((s) => (
        <div key={s.id} className="serving">
          <label>Название<input placeholder="1 шт" value={s.name} onChange={(e) => setServing(s.id, 'name', e.target.value)} /></label>
          <label>Граммы<input inputMode="decimal" value={s.grams} onChange={(e) => setServing(s.id, 'grams', e.target.value)} /></label>
          <button type="button" className="secondary" onClick={() => setServings(servings.filter((x) => x.id !== s.id))}>Убрать порцию</button>
        </div>
      ))}
      <button type="button" className="secondary" onClick={() => setServings([...servings, { id: crypto.randomUUID(), name: '', grams: '' }])}>
        Добавить порцию
      </button>
      {input('barcode', 'Штрих-код (можно не заполнять)', 'numeric')}
      <p role="status">{message}</p>
      <button type="button" disabled={busy} onClick={() => void save()}>Сохранить продукт</button>
      <button type="button" className="secondary" onClick={() => onDone()}>Отмена</button>
    </section>
  );
}
