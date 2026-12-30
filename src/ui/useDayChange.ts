import { useEffect } from 'react';
import { toDayKey } from '../domain/dates';

/** Вызывает onChange, если при открытом приложении наступил другой календарный день. */
export function useDayChange(today: string, onChange: () => unknown): void {
  useEffect(() => {
    const timer = setInterval(() => {
      if (toDayKey(new Date()) !== today) void onChange();
    }, 30_000);
    return () => clearInterval(timer);
  }, [today, onChange]);
}
