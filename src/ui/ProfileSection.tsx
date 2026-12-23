import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { getProfile, saveProfile, type ProfileData } from '../db/profile';
import { fullYears, isDayKey, toDayKey } from '../domain/dates';
import { AppError } from '../domain/errors';
import { ACTIVITY, GOAL, calculateNorm, needsDoctorWarning } from '../domain/norm';
import { parseNumber } from '../domain/numbers';

const empty = {
  sex: 'male', birthDate: '', height: '', weight: '', target: '', activity: 'min', goal: 'keep',
  protein: '25', fat: '30', carbs: '45',
  manual: false, mCalories: '', mProtein: '', mFat: '', mCarbs: '',
};
type Form = typeof empty;

function toForm(p: ProfileData): Form {
  const m = p.manualNorm;
  return {
    sex: p.sex, birthDate: p.birthDate, height: String(p.heightCm), weight: String(p.weightKg),
    target: String(p.targetWeightKg), activity: p.activity, goal: p.goal,
    protein: String(p.macroPercent.protein), fat: String(p.macroPercent.fat), carbs: String(p.macroPercent.carbs),
    manual: m !== null,
    mCalories: m ? String(m.calories) : '', mProtein: m ? String(m.protein) : '',
    mFat: m ? String(m.fat) : '', mCarbs: m ? String(m.carbs) : '',
  };
}

function ageOf(birthDate: string): number {
  if (!isDayKey(birthDate)) throw new AppError('BIRTH_DATE', 'Укажите дату рождения');
  return parseNumber(fullYears(birthDate, toDayKey(new Date())), 'Возраст', { min: 18, max: 100 });
}

function fromForm(f: Form): ProfileData {
  ageOf(f.birthDate);
  const num = (v: string, field: string, min: number, max: number) => parseNumber(v, field, { min, max });
  const macroPercent = {
    protein: num(f.protein, 'Белки, %', 0, 100),
    fat: num(f.fat, 'Жиры, %', 0, 100),
    carbs: num(f.carbs, 'Углеводы, %', 0, 100),
  };
  if (Math.abs(macroPercent.protein + macroPercent.fat + macroPercent.carbs - 100) > 0.001) {
    throw new AppError('MACRO_SUM', 'Проценты белков, жиров и углеводов должны в сумме давать 100');
  }
  return {
    sex: f.sex as ProfileData['sex'],
    birthDate: f.birthDate,
    heightCm: num(f.height, 'Рост', 100, 250),
    weightKg: num(f.weight, 'Вес', 30, 300),
    targetWeightKg: num(f.target, 'Целевой вес', 30, 300),
    activity: f.activity as ProfileData['activity'],
    goal: f.goal as ProfileData['goal'],
    macroPercent,
    manualNorm: f.manual
      ? {
          calories: num(f.mCalories, 'Калории', 500, 10000),
          protein: num(f.mProtein, 'Белки, г', 0, 1000),
          fat: num(f.mFat, 'Жиры, г', 0, 1000),
          carbs: num(f.mCarbs, 'Углеводы, г', 0, 2000),
        }
      : null,
  };
}

export function ProfileSection() {
  const [form, setForm] = useState<Form>(empty);
  const [saved, setSaved] = useState<ProfileData>();
  const [message, setMessage] = useState('');

  const fail = async (error: unknown) => setMessage(await reportError(db, error, __APP_VERSION__));

  useEffect(() => {
    getProfile(db)
      .then((p) => {
        if (!p) return;
        setSaved(p);
        setForm(toForm(p));
      })
      .catch(fail);
  }, []);

  const set = (key: keyof Form, value: string | boolean) => {
    setForm((old) => ({ ...old, [key]: value }));
    setMessage('');
  };

  const save = async () => {
    try {
      const data = fromForm(form);
      await saveProfile(db, data);
      setSaved(data);
      setMessage('Анкета сохранена');
    } catch (error) {
      // Ошибка ввода — не сбой программы, в журнал не пишем.
      if (error instanceof AppError) setMessage(error.message);
      else await fail(error);
    }
  };

  const input = (key: keyof Form, label: string, type = 'text') => (
    <label>
      {label}
      <input type={type} inputMode={type === 'text' ? 'decimal' : undefined}
        value={String(form[key])} onChange={(e) => set(key, e.target.value)} />
    </label>
  );
  const select = (key: keyof Form, label: string, options: [string, string][]) => (
    <label>
      {label}
      <select value={String(form[key])} onChange={(e) => set(key, e.target.value)}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>{text}</option>
        ))}
      </select>
    </label>
  );

  let norm;
  if (saved) {
    const age = fullYears(saved.birthDate, toDayKey(new Date()));
    norm = saved.manualNorm ?? calculateNorm({ ...saved, age });
  }

  return (
    <section>
      {saved && norm && (
        <div className="norm">
          <h2>Норма на день{saved.manualNorm ? ' (задана вручную)' : ''}</h2>
          <p className="big">{norm.calories} ккал</p>
          <p>Белки {norm.protein} г · Жиры {norm.fat} г · Углеводы {norm.carbs} г</p>
          {needsDoctorWarning(norm.calories, saved.sex) && (
            <p className="warning">Норма очень низкая. Обсудите её с врачом.</p>
          )}
        </div>
      )}
      <h2>Анкета</h2>
      {select('sex', 'Пол', [['male', 'Мужской'], ['female', 'Женский']])}
      {input('birthDate', 'Дата рождения', 'date')}
      {input('height', 'Рост, см')}
      {input('weight', 'Вес, кг')}
      {input('target', 'Целевой вес, кг')}
      {select('activity', 'Активность', Object.entries(ACTIVITY).map(([k, v]) => [k, v.label]))}
      {select('goal', 'Цель', Object.entries(GOAL).map(([k, v]) => [k, v.label]))}
      {input('protein', 'Белки, %')}
      {input('fat', 'Жиры, %')}
      {input('carbs', 'Углеводы, %')}
      <label className="check">
        <input type="checkbox" checked={form.manual} onChange={(e) => set('manual', e.target.checked)} />
        Задать норму вручную
      </label>
      {form.manual && (
        <>
          {input('mCalories', 'Калории, ккал')}
          {input('mProtein', 'Белки, г')}
          {input('mFat', 'Жиры, г')}
          {input('mCarbs', 'Углеводы, г')}
        </>
      )}
      <button type="button" onClick={() => void save()}>Сохранить анкету</button>
      <p role="status">{message}</p>
    </section>
  );
}
