/** Tile grid for every level. Paths, slots, and movement all come from these waypoints. */

export const TILE = 20;
export const COLS = 18;
export const ROWS = 32;

/** Orthogonal corners. Starts under the window and stops in front of the cake. */
export const WAYPOINTS = [
  { x: 9, y: 7 },
  { x: 9, y: 11 },
  { x: 4, y: 11 },
  { x: 4, y: 14 },
  { x: 13, y: 14 },
  { x: 13, y: 17 },
  { x: 5, y: 17 },
  { x: 5, y: 20 },
  { x: 12, y: 20 },
  { x: 12, y: 22 },
  { x: 7, y: 22 },
];

/**
 * Stands in even rows beside the corridors.
 * a, f, h, i, k, l stay on the bends the five-helper plan uses.
 */
export const SLOTS = [
  { id: 'g', x: 8, y: 8 },
  { id: 'b', x: 10, y: 8 },
  { id: 'r', x: 6, y: 10 },
  { id: 'c', x: 8, y: 10 },
  { id: 'd', x: 10, y: 10 },
  { id: 'e', x: 3, y: 12 },
  { id: 'v', x: 6, y: 12 },
  { id: 'a', x: 8, y: 12 },
  { id: 'n', x: 3, y: 14 },
  { id: 'o', x: 10, y: 13 },
  { id: 'p', x: 12, y: 13 },
  { id: 'q', x: 14, y: 14 },
  { id: 'f', x: 8, y: 16 },
  { id: 'w', x: 10, y: 15 },
  { id: 's', x: 12, y: 15 },
  { id: 't', x: 14, y: 16 },
  { id: 'h', x: 7, y: 18 },
  { id: 'i', x: 9, y: 18 },
  { id: 'y', x: 12, y: 18 },
  { id: 'z', x: 4, y: 20 },
  { id: 'k', x: 8, y: 19 },
  { id: 'j', x: 6, y: 21 },
  { id: 'l', x: 8, y: 21 },
  { id: 'm', x: 10, y: 21 },
];

export function countTurns(waypoints) {
  let turns = 0;
  for (let i = 1; i < waypoints.length - 1; i++) {
    const a = waypoints[i - 1];
    const b = waypoints[i];
    const c = waypoints[i + 1];
    const inX = Math.sign(b.x - a.x);
    const inY = Math.sign(b.y - a.y);
    const outX = Math.sign(c.x - b.x);
    const outY = Math.sign(c.y - b.y);
    if (inX !== outX || inY !== outY) turns += 1;
  }
  return turns;
}

/** Walk cell by cell. Consecutive cells are orthogonal neighbors. */
export function tracePath(waypoints) {
  const cells = [];
  const push = (x, y) => {
    const last = cells[cells.length - 1];
    if (last && last.x === x && last.y === y) return;
    cells.push({ x, y });
  };
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    if (a.x !== b.x && a.y !== b.y) throw new Error('waypoint must be orthogonal');
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    let x = a.x;
    let y = a.y;
    push(x, y);
    while (x !== b.x || y !== b.y) {
      x += dx;
      y += dy;
      push(x, y);
    }
  }
  return cells;
}

export function cellCenter(cell, tile = TILE) {
  return { x: cell.x * tile + tile / 2, y: cell.y * tile + tile / 2 };
}

export function pathPoints(cells, tile = TILE) {
  return cells.map((cell) => cellCenter(cell, tile));
}

export function polylineLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return total;
}

function fillRect(into, x0, y0, x1, y1) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) into.push(x + ',' + y);
  }
}

/** Furniture the toddler walks around. The enemy path stays open. */
const furniture = [];
fillRect(furniture, 0, 0, 17, 5);
fillRect(furniture, 0, 6, 3, 9);
fillRect(furniture, 4, 6, 5, 8);
fillRect(furniture, 6, 6, 12, 6);
fillRect(furniture, 13, 4, 17, 8);
fillRect(furniture, 0, 15, 3, 17);
fillRect(furniture, 15, 15, 17, 17);
fillRect(furniture, 1, 18, 2, 20);
fillRect(furniture, 5, 10, 5, 11);
fillRect(furniture, 2, 12, 2, 13);
fillRect(furniture, 15, 10, 15, 11);
fillRect(furniture, 13, 13, 13, 14);
fillRect(furniture, 5, 23, 12, 26);
fillRect(furniture, 13, 22, 17, 28);

const pathKeys = new Set(tracePath(WAYPOINTS).map((cell) => cell.x + ',' + cell.y));
export const BLOCKED = new Set(furniture.filter((key) => !pathKeys.has(key)));

/** Furniture cells for another level, with the enemy path kept open. */
export function furnitureSet(rects, pathCells) {
  const open = new Set(pathCells.map((cell) => cell.x + ',' + cell.y));
  const cells = [];
  for (const [x0, y0, x1, y1] of rects) fillRect(cells, x0, y0, x1, y1);
  return new Set(cells.filter((key) => !open.has(key)));
}

export function isBlocked(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  return BLOCKED.has(x + ',' + y);
}

export function pointAlong(points, dist) {
  if (!points.length) return { x: 0, y: 0 };
  if (dist <= 0) return { x: points[0].x, y: points[0].y };
  let left = dist;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    if (left <= len || i === points.length - 1) {
      const t = len === 0 ? 0 : Math.min(1, left / len);
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
      };
    }
    left -= len;
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y };
}
