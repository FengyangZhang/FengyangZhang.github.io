/** Wizard-school great hall, age 8. The path is drawn on top of the room. */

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

/** Shorter bends than the kindergarten, starting higher and ending at the hall door. */
export const WAYPOINTS3 = [
  { x: 7, y: 8 },
  { x: 11, y: 8 },
  { x: 11, y: 11 },
  { x: 6, y: 11 },
  { x: 6, y: 14 },
  { x: 12, y: 14 },
  { x: 12, y: 17 },
  { x: 6, y: 17 },
  { x: 6, y: 20 },
  { x: 11, y: 20 },
  { x: 11, y: 22 },
  { x: 8, y: 22 },
  { x: 8, y: 24 },
];

const FURNITURE3 = [
  [0, 0, 17, 6],
  [0, 7, 4, 22],
  [13, 7, 17, 22],
  [0, 24, 5, 31],
  [12, 24, 17, 31],
];

const cells = tracePath(WAYPOINTS3);
const blocked = furnitureSet(FURNITURE3, cells);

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

export const SLOTS3 = laySlots(cells, blocked);

export function level3Parts() {
  return {
    mapW: COLS * TILE,
    mapH: ROWS * TILE,
    tile: TILE,
    cells,
    points: pathPoints(cells),
    pathLen: polylineLength(pathPoints(cells)),
    turns: countTurns(WAYPOINTS3),
    slots: SLOTS3.map((slot) => ({ ...slot, ...cellCenter(slot) })),
    blocked,
    cake: { x: 170, y: 510 },
    heroStart: cellCenter({ x: 8, y: 28 }),
  };
}
