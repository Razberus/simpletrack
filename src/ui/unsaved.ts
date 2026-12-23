import { useEffect, useRef } from 'react';
import { writeDraft, type Draft } from '../platform/drafts';

export interface Unsaved {
  /** Возвращает false, если сохранить не удалось. */
  save: () => Promise<boolean>;
  discard: () => void;
}

/** Открытая изменённая форма, из которой нельзя уйти незаметно. */
export const guard: { current: Unsaved | null } = { current: null };

/** draft равен null, пока в форме ничего не изменено. */
export function useUnsaved(draft: Draft | null, actions: Unsaved): void {
  const dirty = useRef(false);
  const latest = useRef(actions);
  latest.current = actions;
  const json = draft ? JSON.stringify(draft) : '';

  const clear = () => {
    if (!dirty.current) return;
    dirty.current = false;
    guard.current = null;
    writeDraft(null);
  };

  useEffect(() => {
    if (!json) return clear();
    dirty.current = true;
    guard.current = { save: () => latest.current.save(), discard: () => latest.current.discard() };
    writeDraft(JSON.parse(json) as Draft);
  }, [json]);

  // Форму закрыли кнопкой: черновик больше не нужен. При закрытии приложения это не вызывается.
  useEffect(() => clear, []);
}
