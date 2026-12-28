import { useEffect, useRef, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { startScanner } from '../platform/scanner';

export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const found = useRef(onCode);
  found.current = onCode;

  useEffect(() => {
    let closed = false;
    let stop: (() => void) | undefined;
    const off = () => {
      closed = true;
      stop?.();
    };
    startScanner(video.current!, (code) => {
      off();
      found.current(code);
    })
      .then((s) => (closed ? s() : (stop = s)))
      .catch(async (error) => setMessage(await reportError(db, error, __APP_VERSION__)));
    // Камера не должна работать, когда приложение свёрнуто или открыта другая вкладка.
    const watch = setInterval(() => {
      if (document.visibilityState !== 'visible' || video.current?.offsetParent === null) onClose();
    }, 500);
    return () => {
      clearInterval(watch);
      off();
    };
  }, []);

  return (
    <section>
      <h2>Штрих-код</h2>
      <p>Наведите камеру на полоски.</p>
      <video ref={video} className="camera" muted playsInline />
      {message && <p role="alert">{message}</p>}
      <label>Или введите цифры<input inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} /></label>
      <button type="button" disabled={!typed.trim()} onClick={() => onCode(typed.trim())}>Найти</button>
      <button type="button" className="secondary" onClick={onClose}>Отмена</button>
    </section>
  );
}
