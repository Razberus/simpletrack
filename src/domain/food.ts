import type { Nutrients } from '../db/types';
import { AppError } from './errors';
import { parseNumber } from './numbers';

export function parseNutrients(v: Record<keyof Nutrients, string>): Nutrients {
  const n = {
    calories: parseNumber(v.calories, 'Калории', { min: 0, max: 900 }),
    protein: parseNumber(v.protein, 'Белки', { min: 0, max: 100 }),
    fat: parseNumber(v.fat, 'Жиры', { min: 0, max: 100 }),
    carbs: parseNumber(v.carbs, 'Углеводы', { min: 0, max: 100 }),
  };
  if (n.protein + n.fat + n.carbs > 100.0001) {
    throw new AppError('FOOD_SUM', 'Белки, жиры и углеводы вместе не могут быть больше 100 г');
  }
  return n;
}

/** Клетчатка необязательна: пустое поле означает «не указано», а не ноль. */
export function parseFiber(value: string, n: Nutrients): number | undefined {
  if (!value.trim()) return undefined;
  const fiber = parseNumber(value, 'Клетчатка', { min: 0, max: 100 });
  if (n.protein + n.fat + n.carbs + fiber > 100.0001) {
    throw new AppError('FOOD_SUM', 'Белки, жиры, углеводы и клетчатка вместе не могут быть больше 100 г');
  }
  return fiber;
}

export const macroCalories = (n: Nutrients): number => 4 * n.protein + 9 * n.fat + 4 * n.carbs;

/** Калории расходятся с расчётом по БЖУ больше чем на 20 %. */
export const caloriesSuspicious = (n: Nutrients): boolean =>
  Math.abs(n.calories - macroCalories(n)) > 0.2 * macroCalories(n);
