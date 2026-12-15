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

/** Eleven turns on a highway from the bridge down to the cake. */
export const WAYPOINTS5 = [
  { x: 9, y: 8 },
  { x: 12, y: 8 },
  { x: 12, y: 10 },
  { x: 5, y: 10 },
  { x: 5, y: 13 },
  { x: 12, y: 13 },
  { x: 12, y: 17 },
  { x: 6, y: 17 },
  { x: 6, y: 20 },
  { x: 11, y: 20 },
  { x: 11, y: 22 },
  { x: 8, y: 22 },
  { x: 8, y: 24 },
];

const FURNITURE5 = [
  [0, 0, 17, 7],
  [0, 8, 4, 12],
  [0, 14, 3, 22],
  [8, 14, 11, 16],
  [14, 9, 17, 15],
  [13, 16, 17, 19],
  [0, 25, 4, 31],
  [12, 25, 17, 31],
  [0, 28, 17, 31],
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
      if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1 || y >= 24) continue;
      if (path.has(key) || walls.has(key) || seen.has(key)) continue;
      seen.add(key);
      cand.push({ x, y });
    }
  }
  cand.sort((a, b) => a.y - b.y || a.x - b.x);
  const chosen = [];
  const tooClose = (cell) => chosen.some((slot) => (
    Math.max(Math.abs(slot.x - cell.x), Math.abs(slot.y - cell.y)) < 2
  ));
  for (const cell of cand) {
    if (tooClose(cell)) continue;
    chosen.push(cell);
    if (chosen.length >= 24) break;
  }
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
    cake: { x: 170, y: 508 },
    heroStart: cellCenter({ x: 6, y: 27 }),
  };
}
