const pad = (n: number) => String(n).padStart(2, '0');

/** День по часам телефона в виде ГГГГ-ММ-ДД. */
export function toDayKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isDayKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  return toDayKey(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)) === value;
}

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString('ru', { dateStyle: 'medium', timeStyle: 'short' });
}

export const EXPORT_REMINDER_MS = 7 * 24 * 60 * 60 * 1000;

/** Полных лет на день today. Оба дня в виде ГГГГ-ММ-ДД. */
export function fullYears(birth: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birth.slice(0, 4));
  return today.slice(5) < birth.slice(5) ? years - 1 : years;
}

/** Расставляет точки по мере набора: 15011996 → 15.01.1996. */
export function maskDate(text: string): string {
  const d = text.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('.');
}

export function dateToDayKey(text: string): string | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text);
  const key = m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  return isDayKey(key) ? key : null;
}

export const dayKeyToDate = (key: string): string => key.split('-').reverse().join('.');

export const timezoneOffsetNow = (): number => new Date().getTimezoneOffset();

export const formatDay = (key: string): string =>
  new Date(`${key}T12:00:00`).toLocaleDateString('ru', { day: 'numeric', month: 'long', weekday: 'short' });

export function shiftDay(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00`);
  date.setDate(date.getDate() + days);
  return toDayKey(date);
}

export const daysBetween = (from: string, to: string): number =>
  Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86_400_000);
