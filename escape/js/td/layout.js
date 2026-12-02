/** Tile grid for every level. Paths, slots, and movement all come from these waypoints. */

export const TILE = 16;
export const COLS = 12;
export const ROWS = 18;

/** Orthogonal corners only. Level 1 snakes across the nursery floor. */
export const WAYPOINTS = [
  { x: 6, y: 2 },
  { x: 6, y: 4 },
  { x: 9, y: 4 },
  { x: 9, y: 7 },
  { x: 2, y: 7 },
  { x: 2, y: 10 },
  { x: 8, y: 10 },
  { x: 8, y: 13 },
  { x: 3, y: 13 },
  { x: 3, y: 16 },
];

/** Bends where one tower can see two lanes. */
export const SLOTS = [
  { id: 'a', x: 7, y: 5 },
  { id: 'b', x: 8, y: 5 },
  { id: 'c', x: 5, y: 5 },
  { id: 'd', x: 7, y: 6 },
  { id: 'e', x: 4, y: 8 },
  { id: 'f', x: 6, y: 8 },
  { id: 'g', x: 5, y: 9 },
  { id: 'h', x: 3, y: 8 },
  { id: 'i', x: 7, y: 8 },
  { id: 'j', x: 5, y: 11 },
  { id: 'k', x: 6, y: 11 },
  { id: 'l', x: 7, y: 12 },
  { id: 'm', x: 4, y: 14 },
  { id: 'n', x: 6, y: 14 },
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
