/** Campaign candles. Mid-wave state is not saved; retry only restarts the level. */

export const SAVE_KEY = 'xingzhu-td-v1';
export const CANDLE_TOTAL = 5;

export function blankProgress() {
  return { candles: [] };
}

export function loadProgress(storage) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return blankProgress();
    const data = JSON.parse(raw);
    const candles = Array.isArray(data?.candles) ? data.candles.filter((id) => typeof id === 'string') : [];
    return { candles };
  } catch {
    return blankProgress();
  }
}

export function saveProgress(storage, progress) {
  storage.setItem(SAVE_KEY, JSON.stringify({ candles: progress.candles }));
}

export function grantCandle(progress, id) {
  if (!id || progress.candles.includes(id)) return false;
  progress.candles.push(id);
  return true;
}
