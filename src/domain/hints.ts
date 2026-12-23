import type { Profile } from '../db/types';
import { one } from './portion';

export type Metric = 'calories' | 'protein' | 'fat' | 'carbs' | 'fiber';
/** 14 г клетчатки на 1000 ккал, но не меньше 25 г (ориентир ВОЗ для взрослых). */
export const fiberNorm = (calories: number): number => Math.max(25, Math.round((calories * 14) / 1000));
export interface Hint { text: string; tone: 'normal' | 'good' | 'near' | 'over' }

/** Подсказка по показателю: что с ним делать и где он сейчас. «Близко» — с 90 % нормы. */
export function hint(metric: Metric, value: number, norm: number, goal: Profile['goal']): Hint {
  const round = (n: number) => (metric === 'calories' ? Math.round(n) : Math.round(n * 10) / 10);
  const eaten = round(value);
  const diff = round(Math.abs(norm - eaten));
  const amount = metric === 'calories' ? `${one(diff)} ккал` : `${one(diff)} г`;
  const mustReach = metric === 'protein' || metric === 'fiber' || (metric === 'calories' && goal === 'gain');
  if (mustReach) {
    return eaten >= norm
      ? { text: 'Набрано', tone: 'good' }
      : { text: `Желательно добрать: ещё ${amount}`, tone: 'normal' };
  }
  const aim = metric === 'calories' && goal === 'lose' ? 'Не превышать, но и сильно не недобирать' : 'Держаться около нормы';
  if (eaten > norm) return { text: `${metric === 'calories' ? 'Превышено' : 'Больше нормы'} на ${amount}`, tone: 'over' };
  if (eaten >= norm * 0.9) return { text: `Близко к норме: осталось ${amount}`, tone: 'near' };
  return { text: `${aim}: можно ещё ${amount}`, tone: 'normal' };
}
