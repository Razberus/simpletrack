/** Выбранный день переживает обновление страницы, но не полное закрытие приложения. */
const KEY = 'diaryDay';

export function readPickedDay(): string | undefined {
  try {
    return sessionStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writePickedDay(day: string | undefined): void {
  try {
    if (day) sessionStorage.setItem(KEY, day);
    else sessionStorage.removeItem(KEY);
  } catch {
    // Без хранилища сессии день просто не запомнится.
  }
}
