/** Silicon Valley, age 32. Highway 101 is painted on the bay map. */

import {
  COLS,
  ROWS,
  TILE,
  cellCenter,
  countTurns,
  furnitureSet,
  polylineLength,
  tracePath,
} from './layout.js';

/**
 * 101 along the bay shore. It starts in San Francisco and runs south,
 * bending with the coast, to the cake beside home in Santa Clara.
 * The corners are only the grid the smooth road passes through.
 */
export const WAYPOINTS5 = [
  { x: 4, y: 7 },
  { x: 4, y: 15 },
  { x: 6, y: 15 },
  { x: 6, y: 16 },
  { x: 7, y: 16 },
  { x: 7, y: 17 },
  { x: 8, y: 17 },
  { x: 8, y: 19 },
  { x: 7, y: 19 },
  { x: 8, y: 19 },
  { x: 8, y: 20 },
  { x: 9, y: 20 },
  { x: 9, y: 21 },
  { x: 10, y: 21 },
  { x: 10, y: 24 },
  { x: 11, y: 24 },
  { x: 11, y: 26 },
];

/** Samples of the painted highway. Enemies walk this curve, not the tile grid. */
export const ROUTE5 = [
  { x: 83.5, y: 150 },
  { x: 84.0, y: 158 },
  { x: 85.2, y: 166 },
  { x: 87.5, y: 174 },
  { x: 90.9, y: 182 },
  { x: 93.6, y: 190 },
  { x: 92.0, y: 198 },
  { x: 88.2, y: 206 },
  { x: 84.2, y: 213 },
  { x: 80.9, y: 221 },
  { x: 81.4, y: 229 },
  { x: 82.9, y: 237 },
  { x: 84.7, y: 245 },
  { x: 85.6, y: 253 },
  { x: 85.1, y: 261 },
  { x: 86.3, y: 269 },
  { x: 89.1, y: 277 },
  { x: 90.7, y: 285 },
  { x: 93.2, y: 293 },
  { x: 97.1, y: 301 },
  { x: 103.0, y: 308 },
  { x: 109.8, y: 313 },
  { x: 116.5, y: 318 },
  { x: 123.3, y: 323 },
  { x: 130.0, y: 328 },
  { x: 136.8, y: 333 },
  { x: 143.5, y: 338 },
  { x: 150.3, y: 343 },
  { x: 157.0, y: 348 },
  { x: 163.5, y: 353 },
  { x: 168.4, y: 360 },
  { x: 173.6, y: 367 },
  { x: 168.8, y: 375 },
  { x: 162.0, y: 380 },
  { x: 155.3, y: 385 },
  { x: 155.1, y: 393 },
  { x: 161.4, y: 399 },
  { x: 168.1, y: 404 },
  { x: 174.9, y: 409 },
  { x: 181.6, y: 414 },
  { x: 188.4, y: 419 },
  { x: 195.1, y: 424 },
  { x: 201.9, y: 429 },
  { x: 212.0, y: 436.1 },
  { x: 218.5, y: 444.3 },
  { x: 218.0, y: 455.2 },
  { x: 218.4, y: 467.9 },
  { x: 219.7, y: 481.5 },
  { x: 221.8, y: 495.1 },
  { x: 224.6, y: 507.8 },
  { x: 227.8, y: 518.7 },
  { x: 231.2, y: 526.9 },
  { x: 235.9, y: 532.0 },
];

const WATER5 = [
  2, 0, 3, 0, 2, 1, 3, 1, 4, 1, 3, 2, 4, 2, 5, 2, 2, 3, 3, 3, 4, 3, 5, 3, 6, 3,
  2, 4, 3, 4, 4, 4, 5, 4, 6, 4, 0, 5, 3, 5, 4, 5, 5, 5, 6, 5, 0, 6, 1, 6, 4, 6, 5, 6,
  0, 7, 1, 7, 5, 7, 0, 8, 1, 8, 5, 8, 6, 8, 7, 8, 0, 9, 1, 9, 5, 9, 6, 9, 7, 9,
  0, 10, 1, 10, 5, 10, 6, 10, 7, 10, 0, 11, 1, 11, 5, 11, 6, 11, 7, 11, 8, 11, 9, 11,
  0, 12, 1, 12, 5, 12, 6, 12, 7, 12, 8, 12, 9, 12, 0, 13, 1, 13, 5, 13, 6, 13, 7, 13, 8, 13, 9, 13,
  0, 14, 1, 14, 5, 14, 6, 14, 7, 14, 8, 14, 9, 14, 0, 15, 7, 15, 8, 15, 9, 15,
  0, 16, 8, 16, 9, 16, 10, 16, 0, 17, 9, 17, 10, 17, 0, 18, 1, 18, 9, 18, 10, 18,
  0, 19, 1, 19, 2, 19, 11, 19, 12, 19, 0, 20, 1, 20, 2, 20, 11, 20, 12, 20,
  0, 21, 1, 21, 2, 21, 12, 21, 0, 22, 1, 22, 2, 22, 0, 23, 1, 23, 2, 23, 3, 23,
  0, 24, 1, 24, 2, 24, 3, 24, 0, 25, 1, 25, 2, 25, 3, 25, 0, 26, 1, 26, 2, 26, 3, 26,
  0, 27, 1, 27, 2, 27, 3, 27, 0, 28, 1, 28, 2, 28, 3, 28, 0, 29, 1, 29, 2, 29, 3, 29,
  0, 30, 1, 30, 2, 30, 3, 30, 0, 31, 1, 31, 2, 31, 3, 31,
];

const cells = tracePath(WAYPOINTS5);
const blocked = furnitureSet([], cells);
const onRoad = new Set(cells.map((cell) => cell.x + ',' + cell.y));
for (let i = 0; i < WATER5.length; i += 2) {
  const key = WATER5[i] + ',' + WATER5[i + 1];
  if (!onRoad.has(key)) blocked.add(key);
}

function laySlots(pathCells, walls) {
  const path = new Set(pathCells.map((cell) => cell.x + ',' + cell.y));
  const cand = [];
  const seen = new Set();
  for (const cell of pathCells) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cell.x + dx;
      const y = cell.y + dy;
      const key = x + ',' + y;
      if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1 || y >= 28) continue;
      if (path.has(key) || walls.has(key) || seen.has(key)) continue;
      seen.add(key);
      cand.push({ x, y });
    }
  }
  cand.sort((a, b) => a.y - b.y || a.x - b.x);
  const spaced = [];
  const tooClose = (cell) => spaced.some((slot) => (
    Math.max(Math.abs(slot.x - cell.x), Math.abs(slot.y - cell.y)) < 2
  ));
  for (const cell of cand) {
    if (tooClose(cell)) continue;
    spaced.push(cell);
  }
  const chosen = spaced.length <= 24 ? spaced : Array.from({ length: 24 }, (_, index) => (
    spaced[Math.round(index * (spaced.length - 1) / 23)]
  ));
  chosen.sort((a, b) => a.y - b.y || a.x - b.x);
  const letters = 'abcdefghijklmnopqrstuvwx';
  return chosen.slice(0, 24).map((slot, index) => ({ id: letters[index], x: slot.x, y: slot.y }));
}

export const SLOTS5 = laySlots(cells, blocked);

export function level5Parts() {
  return {
    mapW: COLS * TILE,
    mapH: ROWS * TILE,
    tile: TILE,
    cells,
    points: ROUTE5,
    pathLen: polylineLength(ROUTE5),
    turns: countTurns(WAYPOINTS5),
    slots: SLOTS5.map((slot) => ({ ...slot, ...cellCenter(slot) })),
    blocked,
    cake: { x: 236, y: 532 },
    heroStart: cellCenter({ x: 6, y: 29 }),
  };
}
