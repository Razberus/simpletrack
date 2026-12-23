export const normalize = (text: string): string => text.toLowerCase().replace(/ё/g, 'е').trim();

export const searchText = (name: string, brand: string | undefined, category: string): string =>
  normalize([name, brand, category].filter(Boolean).join(' '));

/** Все слова запроса в любом порядке; знаки вроде % ищутся как обычные. */
export function matches(text: string, query: string): boolean {
  return normalize(query).split(/\s+/).every((word) => text.includes(word));
}
