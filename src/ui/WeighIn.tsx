import { useEffect, useState } from 'react';
import { db } from '../db/db';
import { reportError } from '../db/errorLog';
import { ensureStartWeight, listWeights, saveWeight } from '../db/weights';
import { AppError } from '../domain/errors';
import { needsWeighIn } from '../domain/weighIn';

/** Карточка еженедельного взвешивания: видна, если с прошлой записи прошло 7 дней. */
export function WeighIn({ today, active }: { today: string; active: boolean }) {
  const [due, setDue] = useState(false);
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');

  const fail = async (error: unknown) =>
    setMessage(error instanceof AppError ? error.message : await reportError(db, error, __APP_VERSION__));

  useEffect(() => {
    if (active) ensureStartWeight(db).then(() => listWeights(db)).then((w) => setDue(needsWeighIn(w, today))).catch(fail);
  }, [today, active]);

  const save = async () => {
    try {
      await saveWeight(db, today, value);
      setDue(false);
      setValue('');
      setMessage('');
    } catch (error) {
      await fail(error);
    }
  };

  if (!due) return null;
  return (
    <div className="weigh">
      <h3>Контрольное взвешивание</h3>
      <label>Вес сегодня, кг<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} /></label>
      <button type="button" onClick={() => void save()}>Записать</button>
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
