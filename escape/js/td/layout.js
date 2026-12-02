/** Tile grid for every level. Paths, slots, and movement all come from these waypoints. */

export const TILE = 20;
export const COLS = 18;
export const ROWS = 32;

/** Orthogonal corners. Starts under the window and ends on the cake. */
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
  { x: 6, y: 22 },
  { x: 6, y: 25 },
];

/** Bends where one tower can see two lanes. */
export const SLOTS = [
  { id: 'a', x: 8, y: 12 },
  { id: 'b', x: 6, y: 12 },
  { id: 'c', x: 7, y: 13 },
  { id: 'd', x: 8, y: 15 },
  { id: 'e', x: 10, y: 15 },
  { id: 'f', x: 7, y: 16 },
  { id: 'g', x: 11, y: 16 },
  { id: 'h', x: 7, y: 18 },
  { id: 'i', x: 9, y: 18 },
  { id: 'j', x: 10, y: 18 },
  { id: 'k', x: 8, y: 19 },
  { id: 'l', x: 8, y: 21 },
  { id: 'm', x: 10, y: 21 },
  { id: 'n', x: 11, y: 12 },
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
