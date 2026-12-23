/** Выбранные день и вкладка переживают обновление страницы, но не полное закрытие приложения. */
export function readSession(key: 'diaryDay' | 'tab'): string | undefined {
  try {
    return sessionStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeSession(key: 'diaryDay' | 'tab', value: string | undefined): void {
  try {
    if (value) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } catch {
    // Без хранилища сессии выбор просто не запомнится.
  }
}
