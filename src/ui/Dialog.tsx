import type { ReactNode } from 'react';

export function Dialog({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
