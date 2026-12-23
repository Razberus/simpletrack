export interface Release {
  version: string;
  notes: string[];
}

/** Новые версии добавляются в начало. Пишется для пользователя, без технических слов. */
export const CHANGELOG: Release[] = [
  {
    version: '0.6.3',
    notes: [
      'Несохранённые анкета и продукт не теряются: приложение предложит продолжить.',
      'При уходе из изменённой формы спрашивает, сохранить ли изменения.',
      'Несоответствие цели и веса можно исправить прямо в окне. При «Поддержании» целевой вес не нужен.',
      'После обновления страницы остаётся открытая вкладка.',
    ],
  },
  {
    version: '0.6.2',
    notes: [
      'О новой версии приложение спрашивает: обновить сейчас или позже.',
      'После обновления показывается, что изменилось.',
      'Норма клетчатки считается по калориям: 14 г на 1000 ккал, не меньше 25 г.',
      'Обратите внимание: анкета не сохранится, если желаемый вес не соответствует цели.',
    ],
  },
];

const parts = (v: string) => v.split('.').map(Number);

export function isNewer(a: string, b: string): boolean {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Что показать после обновления; seen — последняя просмотренная версия. */
export function releasesSince(seen: string | undefined): Release[] {
  return seen ? CHANGELOG.filter((r) => isNewer(r.version, seen)) : CHANGELOG.slice(0, 1);
}
