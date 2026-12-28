import { AppError } from '../domain/errors';

// Типов BarcodeDetector в TypeScript нет, описана только используемая часть.
interface Detector { detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]> }
type DetectorClass = new (options: { formats: string[] }) => Detector;

const detectorClass = (): DetectorClass | undefined =>
  (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;

/** Включает заднюю камеру и ждёт код. Возвращает функцию, выключающую камеру. */
export async function startScanner(video: HTMLVideoElement, onCode: (code: string) => void): Promise<() => void> {
  const Detector = detectorClass();
  if (!Detector || !navigator.mediaDevices?.getUserMedia) {
    throw new AppError('SCAN_UNSUPPORTED', 'Этот браузер не умеет читать штрих-коды. Введите цифры вручную.');
  }
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch {
    throw new AppError('SCAN_CAMERA', 'Нет доступа к камере. Разрешите её в настройках сайта или введите цифры вручную.');
  }
  let stopped = false;
  const stop = () => {
    stopped = true;
    stream.getTracks().forEach((t) => t.stop());
  };
  try {
    video.srcObject = stream;
    await video.play();
    const detector = new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
    const tick = async () => {
      if (stopped) return;
      // Кадр, на котором чтение не удалось, просто пропускается.
      const found = await detector.detect(video).catch(() => []);
      if (stopped) return;
      if (found[0]) onCode(found[0].rawValue);
      else setTimeout(() => void tick(), 200);
    };
    void tick();
  } catch {
    stop();
    throw new AppError('SCAN_START', 'Не удалось запустить камеру. Введите цифры вручную.');
  }
  return stop;
}
