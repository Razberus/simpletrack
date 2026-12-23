import type { Nutrients, Profile } from '../db/types';

export const ACTIVITY: Record<Profile['activity'], { factor: number; label: string }> = {
  min: { factor: 1.2, label: 'Минимальная: сидячая работа, без тренировок' },
  light: { factor: 1.375, label: 'Лёгкая: 1–3 тренировки в неделю' },
  medium: { factor: 1.55, label: 'Средняя: 3–5 тренировок' },
  high: { factor: 1.725, label: 'Высокая: 6–7 тренировок' },
  veryHigh: { factor: 1.9, label: 'Очень высокая: тяжёлый труд или 2 тренировки в день' },
};

export const GOAL: Record<Profile['goal'], { factor: number; label: string }> = {
  lose: { factor: 0.85, label: 'Похудение' },
  keep: { factor: 1, label: 'Поддержание' },
  gain: { factor: 1.1, label: 'Набор' },
};

export type NormInput = Pick<Profile, 'sex' | 'heightCm' | 'weightKg' | 'activity' | 'goal' | 'macroPercent'> & {
  age: number;
};

export function calculateNorm(p: NormInput): Nutrients & { bmr: number; tdee: number } {
  const bmr = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
  const tdee = bmr * ACTIVITY[p.activity].factor;
  const calories = Math.round(tdee * GOAL[p.goal].factor);
  const grams = (percent: number, kcalPerGram: number) => Math.round((calories * percent) / 100 / kcalPerGram);
  return {
    bmr,
    tdee,
    calories,
    protein: grams(p.macroPercent.protein, 4),
    fat: grams(p.macroPercent.fat, 9),
    carbs: grams(p.macroPercent.carbs, 4),
  };
}

export const needsDoctorWarning = (calories: number, sex: Profile['sex']): boolean =>
  calories < (sex === 'male' ? 1500 : 1200);

/** Желаемый вес должен соответствовать цели; при поддержании он на расчёт не влияет. */
export function goalConflict(goal: Profile['goal'], weight: number, target: number): string | null {
  if (goal === 'lose' && target >= weight) {
    return 'Для похудения желаемый вес должен быть меньше текущего. Исправьте вес или выберите «Поддержание».';
  }
  if (goal === 'gain' && target <= weight) {
    return 'Для набора желаемый вес должен быть больше текущего. Исправьте вес или выберите «Поддержание».';
  }
  return null;
}
