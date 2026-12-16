/** Silicon Valley, age 32. The highway is drawn on top of the bay map. */

import {
  COLS,
  ROWS,
  TILE,
  cellCenter,
  countTurns,
  furnitureSet,
  pathPoints,
  polylineLength,
  tracePath,
} from './layout.js';

/**
 * 101 down the Peninsula. Trouble starts in San Francisco, beside the
 * Golden Gate, and commutes south toward the cake at home in Santa Clara.
 * Orthogonal jogs keep build spots on both shoulders of the highway.
 */
export const WAYPOINTS5 = [
  { x: 5, y: 3 },
  { x: 8, y: 3 },
  { x: 8, y: 6 },
  { x: 5, y: 6 },
  { x: 5, y: 10 },
  { x: 9, y: 10 },
  { x: 9, y: 14 },
  { x: 10, y: 14 },
  { x: 10, y: 18 },
  { x: 6, y: 18 },
  { x: 6, y: 14 },
  { x: 10, y: 14 },
  { x: 10, y: 18 },
  { x: 6, y: 18 },
  { x: 6, y: 22 },
  { x: 11, y: 22 },
  { x: 11, y: 26 },
  { x: 9, y: 26 },
  { x: 9, y: 28 },
  { x: 13, y: 28 },
  { x: 13, y: 29 },
];

const FURNITURE5 = [
  [0, 0, 17, 1],
  [0, 0, 0, 31],
  [15, 2, 17, 31],
  [14, 22, 17, 31],
  [16, 0, 17, 7],
];

const cells = tracePath(WAYPOINTS5);
const blocked = furnitureSet(FURNITURE5, cells);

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
    points: pathPoints(cells),
    pathLen: polylineLength(pathPoints(cells)),
    turns: countTurns(WAYPOINTS5),
    slots: SLOTS5.map((slot) => ({ ...slot, ...cellCenter(slot) })),
    blocked,
    cake: { x: 270, y: 590 },
    heroStart: cellCenter({ x: 10, y: 30 }),
  };
}
