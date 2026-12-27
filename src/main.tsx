import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { syncBaseFoods } from './db/base';
import { db } from './db/db';
import { reportError } from './db/errorLog';
import { App } from './ui/App';
import './ui/styles.css';

const root = document.getElementById('root');
if (root) {
  // Запускается до отрисовки: списки продуктов прочитаются уже после загрузки базы.
  syncBaseFoods(db).catch((error: unknown) => reportError(db, error, __APP_VERSION__));
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
