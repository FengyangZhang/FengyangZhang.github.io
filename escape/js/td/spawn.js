/** Where each level's enemies come out. Geometry only; the paint is in render.js. */

const TILE = 20;

/** Upright painted mouths. `drop` shifts the door down so it clears build pads. */
export const SPAWN_THEMES = {
  age2: { theme: 'toy', w: 30, h: 20, back: 0, drop: 8, along: 0, aside: 0 },
  age4: { theme: 'play', w: 26, h: 18, back: 2, drop: 8, along: 0, aside: 0 },
  age8: { theme: 'portal', w: 26, h: 18, back: 2, drop: 8, along: 0, aside: 0 },
  age16: { theme: 'school', w: 22, h: 16, back: 0, drop: 6, along: 0, aside: 0 },
  age32: { theme: 'tunnel', w: 22, h: 14, back: 2, drop: 0, along: 16, aside: -12 },
};

export function spawnGate(level) {
  const points = level?.points;
  const spec = SPAWN_THEMES[level?.id];
  if (!points || points.length < 2 || !spec) return null;
  const a = points[0];
  const b = points[1];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const along = spec.along || 0;
  const aside = spec.aside || 0;
  return {
    x: a.x + Math.cos(angle) * along - Math.sin(angle) * aside,
    y: a.y + Math.sin(angle) * along + Math.cos(angle) * aside,
    angle,
    theme: spec.theme,
    w: spec.w,
    h: spec.h,
    back: spec.back,
    drop: spec.drop,
  };
}

/** Threshold of the upright door, shifted off the path so the frame clears pads. */
export function spawnOrigin(gate) {
  const c = Math.cos(gate.angle);
  const s = Math.sin(gate.angle);
  return {
    x: gate.x - c * gate.back,
    y: gate.y - s * gate.back + gate.drop,
  };
}

/** Axis-aligned box of the upright door. y grows downward. */
export function spawnBounds(gate) {
  const origin = spawnOrigin(gate);
  return {
    left: origin.x - gate.w / 2,
    right: origin.x + gate.w / 2,
    top: origin.y - gate.h,
    bottom: origin.y + 3,
  };
}

export function slotPad(slot, tile = TILE) {
  const x = slot.x - tile / 2 + 2;
  const y = slot.y - tile / 2 + 2;
  const s = tile - 4;
  return { left: x, top: y, right: x + s, bottom: y + s };
}

export function hitsSlot(gate, slot, tile = TILE) {
  const pad = slotPad(slot, tile);
  const box = spawnBounds(gate);
  return box.left < pad.right && box.right > pad.left && box.top < pad.bottom && box.bottom > pad.top;
}
