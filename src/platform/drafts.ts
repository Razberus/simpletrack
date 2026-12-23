/** Черновик несохранённой формы переживает закрытие приложения. */
export interface Draft {
  kind: 'profile' | 'food';
  foodId?: string;
  form: unknown;
  servings?: unknown;
}

const KEY = 'draft';

export function readDraft(): Draft | undefined {
  try {
    const draft = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Draft | null;
    return draft && (draft.kind === 'profile' || draft.kind === 'food') ? draft : undefined;
  } catch {
    return undefined;
  }
}

export function writeDraft(draft: Draft | null): void {
  try {
    if (draft) localStorage.setItem(KEY, JSON.stringify(draft));
    else localStorage.removeItem(KEY);
  } catch {
    // Черновик не запомнится, сама форма работает как обычно.
  }
}
