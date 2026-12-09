/** Kindergarten, age 4. The path is drawn on top of the room, not baked into it. */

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

export const WAYPOINTS2 = [
  { x: 5, y: 13 },
  { x: 12, y: 13 },
  { x: 12, y: 15 },
  { x: 6, y: 15 },
  { x: 6, y: 17 },
  { x: 12, y: 17 },
  { x: 12, y: 19 },
  { x: 6, y: 19 },
  { x: 6, y: 21 },
  { x: 11, y: 21 },
  { x: 11, y: 23 },
  { x: 8, y: 23 },
  { x: 8, y: 25 },
];

const FURNITURE2 = [
  [0, 0, 17, 11],
  [0, 12, 3, 20],
  [14, 12, 17, 20],
  [0, 23, 5, 27],
  [12, 23, 17, 28],
  [0, 28, 6, 31],
  [11, 28, 17, 31],
];

const cells = tracePath(WAYPOINTS2);
const blocked = furnitureSet(FURNITURE2, cells);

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
    if (cell.y < 18 || tooClose(cell)) continue;
    chosen.push(cell);
    if (chosen.length >= 4) break;
  }
  for (const cell of cand) {
    if (chosen.length >= 24) break;
    if (chosen.some((slot) => slot.x === cell.x && slot.y === cell.y)) continue;
    if (tooClose(cell)) continue;
    chosen.push(cell);
  }
  chosen.sort((a, b) => a.y - b.y || a.x - b.x);
  const letters = 'abcdefghijklmnopqrstuvwx';
  return chosen.slice(0, 24).map((slot, index) => ({ id: letters[index], x: slot.x, y: slot.y }));
}

export const SLOTS2 = laySlots(cells, blocked);

export function level2Parts() {
  return {
    mapW: COLS * TILE,
    mapH: ROWS * TILE,
    tile: TILE,
    cells,
    points: pathPoints(cells),
    pathLen: polylineLength(pathPoints(cells)),
    turns: countTurns(WAYPOINTS2),
    slots: SLOTS2.map((slot) => ({ ...slot, ...cellCenter(slot) })),
    blocked,
    cake: { x: 170, y: 530 },
    heroStart: cellCenter({ x: 8, y: 30 }),
  };
}
