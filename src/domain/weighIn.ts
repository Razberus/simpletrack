import { shiftDay } from './dates';

export const needsWeighIn = (weights: { dayKey: string }[], today: string): boolean => {
  const limit = shiftDay(today, -7);
  return !weights.some((w) => w.dayKey > limit);
};
