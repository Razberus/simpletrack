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
