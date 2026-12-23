import { AppError } from './errors';

export function parseNumber(value: unknown, field: string, { min, max }: { min: number; max: number }): number {
  let n = NaN;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string' && /^-?\d+([.,]\d+)?$/.test(value.trim())) n = Number(value.trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new AppError('NUMBER_INVALID', `Поле «${field}»: нужно число от ${min} до ${max}`);
  }
  return n;
}
