const KEY = 'seenVersion';

export function readSeenVersion(): string | undefined {
  try {
    return localStorage.getItem(KEY) ?? undefined;
  } catch {
    return undefined;
  }
}

export function writeSeenVersion(version: string): void {
  try {
    localStorage.setItem(KEY, version);
  } catch {
    // Не запомнится — окно покажется ещё раз.
  }
}
