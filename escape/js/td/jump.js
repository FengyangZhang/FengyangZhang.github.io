/** Hidden level jump. The save is not rewritten just because a level was opened. */

import { CAMPAIGN } from './levels.js';

export const JUMP_TAPS = 5;
export const JUMP_WINDOW = 2000;

/** `?level=4` is the 16-year-old, the fourth campaign level. */
export function levelFromQuery(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > CAMPAIGN.length) return null;
  const item = CAMPAIGN[n - 1];
  if (!item?.implemented) return null;
  return item;
}

/** How many candles to show already lit. One less than this level, and only for this visit. */
export function jumpLitCount(levelId) {
  const idx = CAMPAIGN.findIndex((item) => item.id === levelId);
  return idx < 0 ? 0 : idx;
}

/** Five taps inside the window open the menu. Older taps fall off. A single tap does not. */
export function noteSecretTap(taps, now, windowMs = JUMP_WINDOW) {
  const recent = taps.filter((t) => now - t <= windowMs);
  recent.push(now);
  if (recent.length >= JUMP_TAPS) return { taps: [], open: true };
  return { taps: recent, open: false };
}
