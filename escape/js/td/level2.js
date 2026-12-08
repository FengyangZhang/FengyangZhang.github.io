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
  { x: 4, y: 10 },
  { x: 13, y: 10 },
  { x: 13, y: 13 },
  { x: 5, y: 13 },
  { x: 5, y: 16 },
  { x: 14, y: 16 },
  { x: 14, y: 19 },
  { x: 6, y: 19 },
  { x: 6, y: 22 },
  { x: 9, y: 22 },
  { x: 9, y: 23 },
];

const FURNITURE2 = [
  [0, 0, 17, 7],
  [0, 8, 7, 8],
  [10, 8, 17, 8],
  [0, 9, 4, 9],
  [13, 9, 17, 9],
  [0, 10, 2, 11],
  [15, 10, 17, 12],
  [0, 12, 1, 19],
  [16, 12, 17, 19],
  [0, 20, 2, 22],
  [4, 24, 12, 28],
  [13, 24, 17, 29],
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
      if (x < 1 || y < 1 || x >= COLS - 1 || y >= ROWS - 1) continue;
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
    heroStart: cellCenter({ x: 4, y: 30 }),
  };
}
