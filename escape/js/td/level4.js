/** Chinese high-school campus, age 16. The path is drawn on top of the courtyard. */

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

/** Eleven turns through the open courtyard, ending at the school gate. */
export const WAYPOINTS4 = [
  { x: 9, y: 9 },
  { x: 12, y: 9 },
  { x: 12, y: 11 },
  { x: 8, y: 11 },
  { x: 8, y: 13 },
  { x: 12, y: 13 },
  { x: 12, y: 16 },
  { x: 7, y: 16 },
  { x: 7, y: 19 },
  { x: 11, y: 19 },
  { x: 11, y: 21 },
  { x: 8, y: 21 },
  { x: 8, y: 24 },
];

const FURNITURE4 = [
  [0, 0, 17, 7],
  [0, 8, 6, 16],
  [14, 8, 17, 22],
  [0, 18, 5, 31],
  [13, 23, 17, 31],
];

const cells = tracePath(WAYPOINTS4);
const blocked = furnitureSet(FURNITURE4, cells);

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

export const SLOTS4 = laySlots(cells, blocked);

export function level4Parts() {
  return {
    mapW: COLS * TILE,
    mapH: ROWS * TILE,
    tile: TILE,
    cells,
    points: pathPoints(cells),
    pathLen: polylineLength(pathPoints(cells)),
    turns: countTurns(WAYPOINTS4),
    slots: SLOTS4.map((slot) => ({ ...slot, ...cellCenter(slot) })),
    blocked,
    cake: { x: 170, y: 520 },
    heroStart: cellCenter({ x: 8, y: 28 }),
  };
}
