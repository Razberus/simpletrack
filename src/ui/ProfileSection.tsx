import type { Nutrients } from '../db/types';
import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { syncNorm } from '../db/norms';
import { getProfile, saveProfile, type ProfileData } from '../db/profile';
import { dateToDayKey, dayKeyToDate, fullYears, maskDate, toDayKey } from '../domain/dates';
import { AppError } from '../domain/errors';
import { ACTIVITY, GOAL, calculateNorm, goalConflict, needsDoctorWarning } from '../domain/norm';
import { parseNumber } from '../domain/numbers';
import type { Draft } from '../platform/drafts';
import { Dialog } from './Dialog';
import { useUnsaved } from './unsaved';

const empty = {
  sex: 'male', birthDate: '', height: '', weight: '', target: '', activity: 'min', goal: 'keep',
  protein: '25', fat: '30', carbs: '45',
  manual: false, mCalories: '', mProtein: '', mFat: '', mCarbs: '',
};
type Form = typeof empty;

function toForm(p: ProfileData): Form {
  const m = p.manualNorm;
  return {
    sex: p.sex, birthDate: dayKeyToDate(p.birthDate), height: String(p.heightCm), weight: String(p.weightKg),
    target: String(p.targetWeightKg), activity: p.activity, goal: p.goal,
    protein: String(p.macroPercent.protein), fat: String(p.macroPercent.fat), carbs: String(p.macroPercent.carbs),
    manual: m !== null,
    mCalories: m ? String(m.calories) : '', mProtein: m ? String(m.protein) : '',
    mFat: m ? String(m.fat) : '', mCarbs: m ? String(m.carbs) : '',
  };
}

function birthKey(text: string): string {
  const key = dateToDayKey(text);
  if (!key) throw new AppError('BIRTH_DATE', 'Укажите дату рождения в виде ДД.ММ.ГГГГ');
  parseNumber(fullYears(key, toDayKey(new Date())), 'Возраст', { min: 18, max: 100 });
  return key;
}

function fromForm(f: Form): ProfileData {
  const birthDate = birthKey(f.birthDate);
  const num = (v: string, field: string, min: number, max: number) => parseNumber(v, field, { min, max });
  // При ручной норме поля процентов скрыты и берутся по умолчанию, если заполнены неверно.
  const sum = Number(f.protein) + Number(f.fat) + Number(f.carbs);
  if (f.manual && sum !== 100) f = { ...f, protein: empty.protein, fat: empty.fat, carbs: empty.carbs };
  const macroPercent = {
    protein: num(f.protein, 'Белки, %', 0, 100),
    fat: num(f.fat, 'Жиры, %', 0, 100),
    carbs: num(f.carbs, 'Углеводы, %', 0, 100),
  };
  if (Math.abs(macroPercent.protein + macroPercent.fat + macroPercent.carbs - 100) > 0.001) {
    throw new AppError('MACRO_SUM', 'Проценты белков, жиров и углеводов должны в сумме давать 100');
  }
  const weightKg = num(f.weight, 'Вес', 30, 300);
  // При поддержании целевой вес не спрашивается и равен текущему.
  const targetWeightKg = f.goal === 'keep' ? weightKg : num(f.target, 'Целевой вес', 30, 300);
  const conflict = goalConflict(f.goal as ProfileData['goal'], weightKg, targetWeightKg);
  if (conflict) throw new AppError('GOAL_WEIGHT', conflict);
  return {
    sex: f.sex as ProfileData['sex'],
    birthDate,
    heightCm: num(f.height, 'Рост', 100, 250),
    weightKg,
    targetWeightKg,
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

export function ProfileSection({ resume }: { resume?: Draft }) {
  const [form, setForm] = useState<Form>(empty);
  const [saved, setSaved] = useState<ProfileData>();
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [conflict, setConflict] = useState('');

  const fail = async (error: unknown) => setMessage(await reportError(db, error, __APP_VERSION__));

  useEffect(() => {
    getProfile(db)
      .then((p) => {
        if (p) {
          setSaved(p);
          setForm(toForm(p));
        }
        setLoaded(true);
      })
      .catch(fail);
  }, []);

  const set = (key: keyof Form, value: string | boolean) => {
    setForm((old) => ({ ...old, [key]: value }));
    setMessage('');
  };

  useEffect(() => {
    if (resume?.kind !== 'profile') return;
    setForm({ ...empty, ...(resume.form as Partial<Form>) });
    setEditing(true);
  }, [resume]);

  const cancel = () => {
    setForm(saved ? toForm(saved) : empty);
    setEditing(false);
    setConflict('');
    setMessage('');
  };

  const save = async (): Promise<boolean> => {
    // Несоответствие цели и веса исправляется прямо в окне.
    const clash = goalConflict(form.goal as ProfileData['goal'], Number(form.weight.replace(',', '.')), Number(form.target.replace(',', '.')));
    if (clash && form.weight && form.target) {
      setConflict(clash);
      return false;
    }
    setConflict('');
    try {
      const data = fromForm(form);
      await saveProfile(db, data);
      await syncNorm(db, toDayKey(new Date()));
      setSaved(data);
      setForm(toForm(data));
      setEditing(false);
      setMessage('Анкета сохранена');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (error) {
      // Ошибка ввода — не сбой программы, в журнал не пишем.
      if (error instanceof AppError) setMessage(error.message);
      else await fail(error);
      return false;
    }
  };

  const dirty = loaded && JSON.stringify(form) !== JSON.stringify(saved ? toForm(saved) : empty);
  useUnsaved(dirty ? { kind: 'profile', form } : null, { save, discard: cancel });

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

  let norm: Nutrients | undefined;
  if (saved) {
    const age = fullYears(saved.birthDate, toDayKey(new Date()));
    norm = saved.manualNorm ?? calculateNorm({ ...saved, age });
  }

  const share = (grams: number, kcalPerGram: number) =>
    norm && norm.calories > 0 ? Math.round((grams * kcalPerGram * 100) / norm.calories) : 0;
  const macroCalories = norm ? Math.round(norm.protein * 4 + norm.fat * 9 + norm.carbs * 4) : 0;
  const showForm = loaded && (!saved || editing);

  const edit = () => {
    if (saved) setForm(toForm(saved));
    setMessage('');
    setEditing(true);
  };

  return (
    <section>
      {saved && norm && (
        <div className="norm">
          <h2>Норма на день{saved.manualNorm ? ' (задана вручную)' : ''}</h2>
          <p className="big">{norm.calories} ккал</p>
          <p>
            Белки {norm.protein} г ({share(norm.protein, 4)} %)<br />
            Жиры {norm.fat} г ({share(norm.fat, 9)} %)<br />
            Углеводы {norm.carbs} г ({share(norm.carbs, 4)} %)
          </p>
          {Math.abs(macroCalories - norm.calories) > norm.calories * 0.05 && (
            <p className="warning">
              По граммам БЖУ выходит {macroCalories} ккал, а норма {norm.calories} ккал.
            </p>
          )}
          {needsDoctorWarning(norm.calories, saved.sex) && (
            <p className="warning">Норма очень низкая. Обсудите её с врачом.</p>
          )}
        </div>
      )}
      {!editing && <p role="status">{message}</p>}
      {saved && !editing && (
        <button type="button" onClick={edit}>Редактировать анкету</button>
      )}
      {showForm && (
        <>
      <h2>Анкета</h2>
      {select('sex', 'Пол', [['male', 'Мужской'], ['female', 'Женский']])}
      <label>
        Дата рождения
        <input inputMode="numeric" placeholder="ДД.ММ.ГГГГ" value={form.birthDate}
          onChange={(e) => set('birthDate', maskDate(e.target.value))} />
      </label>
      {input('height', 'Рост, см')}
      {input('weight', 'Вес, кг')}
      {select('activity', 'Активность', Object.entries(ACTIVITY).map(([k, v]) => [k, v.label]))}
      {select('goal', 'Цель', Object.entries(GOAL).map(([k, v]) => [k, v.label]))}
      {form.goal !== 'keep' && input('target', 'Целевой вес, кг')}
      {!form.manual && (
        <>
          {input('protein', 'Белки, %')}
          {input('fat', 'Жиры, %')}
          {input('carbs', 'Углеводы, %')}
        </>
      )}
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
      {saved && (
        <button type="button" onClick={cancel}>Отмена</button>
      )}
      <p role="status">{message}</p>
        </>
      )}
      {conflict && (
        <Dialog title="Проверьте цель и вес">
          <p>{conflict}</p>
          {select('goal', 'Цель', Object.entries(GOAL).map(([k, v]) => [k, v.label]))}
          {input('weight', 'Вес, кг')}
          {form.goal !== 'keep' && input('target', 'Целевой вес, кг')}
          <button type="button" onClick={() => void save()}>Сохранить</button>
          <button type="button" className="secondary" onClick={() => setConflict('')}>Вернуться к анкете</button>
        </Dialog>
      )}
    </section>
  );
}
