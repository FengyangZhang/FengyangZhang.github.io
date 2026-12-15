/** Map, foam path, slots, and actors. The path is not part of the background. */

import { pointAlong } from './layout.js';
import { cakeStage } from './sim.js';

const FOAM = ['#e7c99a', '#dcb888', '#d2ae78', '#edd4a8', '#e0c090', '#c9a56e'];

/**
 * On-screen heights in game pixels. The PNG sources stay at their painted
 * resolution; drawWorld's devicePixelRatio transform is what puts them on
 * a retina screen. Do not downsample the files to these sizes.
 */
const HERO_H = { toddler: 30, girl4: 36, girl8: 40, girl16: 44, girl32: 48 };
const DRAW_H = {
  cowboy: 34, dino: 32, slinky: 29, crab: 18, clown: 24, soldier: 24, bear: 40,
  dora: 34, copter: 32, door: 32, cloth: 32, runner: 32, hug: 32, line: 32, teach: 52,
  pupil: 34, owl: 32, broom: 32, pot: 32, glass: 32, robe: 32, troll: 32, ghost: 32, arch: 52,
  pal: 35, bestie: 34, mom: 36, dad: 38, bully: 33, student: 32, thief: 32, cut: 31, exam: 46,
  hubby: 36, doodle: 32, coffee: 32, gate: 32, lunch: 32, blame: 32, meet: 32, ticket: 24, deadline: 52,
};

const sheets = {};

function load(src) {
  const img = new Image();
  img.src = src;
  return img;
}

export function loadArt() {
  const files = {
    map: 'sprites/td/map.png',
    toddler: 'sprites/td/toddler-idle.png',
    cowboy: 'sprites/td/cowboy.png',
    dino: 'sprites/td/dino.png',
    slinky: 'sprites/td/slinky.png',
    crab: 'sprites/td/crab.png',
    clown: 'sprites/td/clown.png',
    soldier: 'sprites/td/soldier.png',
    bear: 'sprites/td/bear.png',
    map2: 'sprites/td/map2.png',
    girl4: 'sprites/td/girl4.png',
    dora: 'sprites/td/dora.png',
    copter: 'sprites/td/copter.png',
    door: 'sprites/td/door.png',
    cloth: 'sprites/td/cloth.png',
    runner: 'sprites/td/runner.png',
    hug: 'sprites/td/hug.png',
    line: 'sprites/td/line.png',
    teach: 'sprites/td/teach.png',
    map3: 'sprites/td/map3.png',
    girl8: 'sprites/td/girl8.png',
    pupil: 'sprites/td/pupil.png',
    owl: 'sprites/td/owl.png',
    broom: 'sprites/td/broom.png',
    pot: 'sprites/td/pot.png',
    glass: 'sprites/td/glass.png',
    robe: 'sprites/td/robe.png',
    troll: 'sprites/td/troll.png',
    ghost: 'sprites/td/ghost.png',
    arch: 'sprites/td/arch.png',
    map4: 'sprites/td/map4.png',
    girl16: 'sprites/td/girl16.png',
    pal: 'sprites/td/pal.png',
    bestie: 'sprites/td/bestie.png',
    mom: 'sprites/td/mom.png',
    dad: 'sprites/td/dad.png',
    bully: 'sprites/td/bully.png',
    student: 'sprites/td/student.png',
    thief: 'sprites/td/thief.png',
    cut: 'sprites/td/cut.png',
    exam: 'sprites/td/exam.png',
    map5: 'sprites/td/map5.png',
    girl32: 'sprites/td/girl32.png',
    hubby: 'sprites/td/hubby.png',
    doodle: 'sprites/td/doodle.png',
    coffee: 'sprites/td/coffee.png',
    gate: 'sprites/td/gate.png',
    lunch: 'sprites/td/lunch.png',
    blame: 'sprites/td/blame.png',
    meet: 'sprites/td/meet.png',
    ticket: 'sprites/td/ticket.png',
    deadline: 'sprites/td/deadline.png',
    cake0: 'sprites/td/cake-0.png',
    cake1: 'sprites/td/cake-1.png',
    cake2: 'sprites/td/cake-2.png',
    cake3: 'sprites/td/cake-3.png',
  };
  for (const [id, src] of Object.entries(files)) sheets[id] = load(src);
  return sheets;
}

function ready(img) {
  return img && img.complete && img.naturalWidth;
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawHighway(ctx, cell, tile, links) {
  const x = cell.x * tile;
  const y = cell.y * tile;
  ctx.fillStyle = '#5c656e';
  ctx.fillRect(x, y, tile, tile);
  ctx.fillStyle = '#7a848e';
  ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
  ctx.fillStyle = '#e6ebf0';
  if (!links.n) ctx.fillRect(x + 2, y + 1, tile - 4, 1);
  if (!links.s) ctx.fillRect(x + 2, y + tile - 2, tile - 4, 1);
  if (!links.w) ctx.fillRect(x + 1, y + 2, 1, tile - 4);
  if (!links.e) ctx.fillRect(x + tile - 2, y + 2, 1, tile - 4);
  ctx.fillStyle = '#f0d15a';
  const across = (links.w || links.e) && !links.n && !links.s;
  const along = (links.n || links.s) && !links.w && !links.e;
  if (across && cell.x % 2 === 0) ctx.fillRect(x + 6, y + 9, 8, 2);
  else if (along && cell.y % 2 === 0) ctx.fillRect(x + 9, y + 6, 2, 8);
}

function drawFoam(ctx, cell, tile, color, links) {
  const x = cell.x * tile;
  const y = cell.y * tile;
  ctx.fillStyle = 'rgba(90, 58, 32, 0.28)';
  ctx.fillRect(x + 1, y + 2, tile, tile);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, tile, tile);
  ctx.fillStyle = 'rgba(120, 78, 40, 0.16)';
  for (let row = 3; row < tile; row += 4) ctx.fillRect(x + 1, y + row, tile - 2, 1);
  ctx.fillStyle = 'rgba(255, 236, 210, 0.35)';
  ctx.fillRect(x + 2, y + 2, tile - 4, 2);
  ctx.fillStyle = 'rgba(90, 58, 32, 0.45)';
  if (!links.n) ctx.fillRect(x, y, tile, 1);
  if (!links.s) ctx.fillRect(x, y + tile - 1, tile, 1);
  if (!links.w) ctx.fillRect(x, y, 1, tile);
  if (!links.e) ctx.fillRect(x + tile - 1, y, 1, tile);
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    const b = a + Math.PI / 5;
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.lineTo(cx + Math.cos(b) * r * 0.45, cy + Math.sin(b) * r * 0.45);
  }
  ctx.closePath();
  ctx.fill();
}

const BAY_LABELS = [
  ['SF', 8, 234],
  ['Stanford', 6, 352],
  ['Google', 14, 400],
  ['Meta', 18, 452],
  ['Apple', 162, 314],
  ['San Jose', 248, 252],
  ['VMware', 250, 428],
  ['Asana', 250, 462],
  ['280', 308, 360],
];

function drawBayLabels(ctx) {
  ctx.font = '8px Fusion Pixel, sans-serif';
  ctx.textAlign = 'left';
  for (const [text, x, y] of BAY_LABELS) {
    ctx.fillStyle = '#fff6e4';
    ctx.fillText(text, x + 1, y + 1);
    ctx.fillStyle = '#2c241c';
    ctx.fillText(text, x, y);
  }
}

function drawSlot(ctx, slot, tile, selected, filled) {
  const x = slot.x - tile / 2 + 2;
  const y = slot.y - tile / 2 + 2;
  const s = tile - 4;
  ctx.fillStyle = '#6b4228';
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = selected ? '#e7c48a' : '#c4894a';
  ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
  if (!filled) drawStar(ctx, slot.x, slot.y, 4, selected ? '#fff1b0' : '#f0d090');
}

function groundShadow(ctx, x, y, width) {
  ctx.fillStyle = 'rgba(42, 28, 16, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 1, Math.max(5, width * 0.38), 3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function spriteWidth(img, height) {
  return img.naturalWidth * (height / img.naturalHeight);
}

/** Draw a high-resolution sprite at a game-pixel height. Smoothing is on only for this blit, so the device-pixel buffer (already scaled by dpr) keeps the painted detail instead of chunky source pixels. */
function paintSprite(ctx, img, height) {
  const width = spriteWidth(img, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -width / 2, -height, width, height);
  ctx.imageSmoothingEnabled = false;
  return width;
}

function drawHero(ctx, state, level, showRange) {
  const sheet = sheets[level.heroSprite || 'hero'];
  const hero = state.hero;
  const tile = level.tile;
  ctx.save();
  if (hero.mark) {
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 8);
    ctx.strokeStyle = 'rgba(255, 236, 150, ' + (0.55 + 0.35 * pulse) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hero.mark.x, hero.mark.y, 5 + pulse * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff6c0';
    ctx.fillRect(hero.mark.x - 2, hero.mark.y - 2, 4, 4);
  }
  if (hero.cool > 0 && level.hero.cooldown > 0) {
    const ready = 1 - hero.cool / level.hero.cooldown;
    ctx.strokeStyle = 'rgba(255, 246, 180, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hero.x, hero.y + 2, 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, ready));
    ctx.stroke();
  }
  if (showRange) {
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(255, 236, 160, 0.9)';
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, level.hero.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  if (state.rage === 'busy') {
    const pulse = 0.55 + 0.45 * Math.sin(state.time * 10);
    const dh = tile * (level.heroSingle ? 2.4 : 2.2);
    ctx.save();
    ctx.translate(hero.x, hero.y - dh * 0.42);
    ctx.fillStyle = 'rgba(255, 186, 64, ' + (0.16 + 0.12 * pulse).toFixed(3) + ')';
    ctx.strokeStyle = 'rgba(255, 140, 32, ' + (0.7 + 0.3 * pulse).toFixed(3) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, tile * 0.9, dh * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (!ready(sheet)) return;
  let lean = 0;
  if (hero.wind > 0) lean = hero.facing === 'left' ? 5 : -5;
  else if (hero.toss > 0) lean = hero.facing === 'left' ? -7 : 7;
  if (level.heroSingle) {
    const dh = HERO_H[level.heroSprite] || 40;
    const dw = spriteWidth(sheet, dh);
    const bob = hero.dest ? Math.sin(state.time * 12) * 1 : 0;
    groundShadow(ctx, hero.x, hero.y + 1, dw);
    ctx.save();
    ctx.translate(hero.x + lean, hero.y + 1 - bob);
    if (hero.facing === 'left') ctx.scale(-1, 1);
    paintSprite(ctx, sheet, dh);
    ctx.restore();
    return;
  }
  // Nursery walk sheets are 4×4. A single painted portrait (age 2) is drawn whole.
  const frameW = 14;
  const frameH = 30;
  if (sheet.naturalWidth < frameW * 2 || sheet.naturalHeight < frameH * 2) {
    const dh = HERO_H[level.heroSprite] || HERO_H.toddler;
    const dw = spriteWidth(sheet, dh);
    groundShadow(ctx, hero.x, hero.y + 1, dw);
    ctx.save();
    ctx.translate(hero.x + lean, hero.y + 1);
    if (hero.facing === 'left') ctx.scale(-1, 1);
    paintSprite(ctx, sheet, dh);
    ctx.restore();
    return;
  }
  const row = { down: 0, left: 1, right: 2, up: 3 }[hero.facing] ?? 0;
  const col = hero.dest ? [1, 2, 3, 2][Math.floor(state.time * 8) % 4] : 0;
  groundShadow(ctx, hero.x, hero.y + 1, frameW);
  ctx.drawImage(
    sheet,
    col * frameW,
    row * frameH,
    frameW,
    frameH,
    hero.x - frameW / 2 + lean,
    hero.y - frameH + 1,
    frameW,
    frameH,
  );
}

function hpBar(ctx, x, y, hp, max, width) {
  ctx.fillStyle = '#2a1c14';
  ctx.fillRect(x - width / 2, y, width, 3);
  ctx.fillStyle = hp / max > 0.4 ? '#7dce6a' : '#e85d4c';
  ctx.fillRect(x - width / 2, y, width * Math.max(0, hp / max), 3);
}

export function drawWorld(ctx, view, level, state, selectedId, armedId) {
  const { scale, ox, oy } = view;
  const dpr = view.dpr || 1;
  const wobble = state.shake > 0 ? Math.round(Math.sin(state.time * 48) * 3) : 0;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const celebrating = state.phase === 'won' && level.id === 'age32';
  ctx.fillStyle = celebrating ? '#1a120c' : '#8d5a32';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox + wobble, dpr * oy);
  ctx.imageSmoothingEnabled = false;

  const mapImg = sheets[level.mapKey || 'map'];
  if (ready(mapImg)) ctx.drawImage(mapImg, 0, 0, level.mapW, level.mapH);
  else {
    ctx.fillStyle = '#c4a06a';
    ctx.fillRect(0, 0, level.mapW, level.mapH);
  }
  if (level.id === 'age16') {
    ctx.fillStyle = '#143028';
    ctx.fillRect(28, 146, 46, 18);
    ctx.fillStyle = '#d7f3e4';
    ctx.font = '8px Fusion Pixel, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('高考', 31, 154);
    ctx.fillText('倒计时', 31, 162);
  }

  const keys = new Set(level.cells.map((cell) => cell.x + ',' + cell.y));
  level.cells.forEach((cell, index) => {
    const links = {
      n: keys.has(cell.x + ',' + (cell.y - 1)),
      s: keys.has(cell.x + ',' + (cell.y + 1)),
      w: keys.has((cell.x - 1) + ',' + cell.y),
      e: keys.has((cell.x + 1) + ',' + cell.y),
    };
    const colors = level.pathColors || FOAM;
    if (level.id === 'age32') drawHighway(ctx, cell, level.tile, links);
    else drawFoam(ctx, cell, level.tile, colors[index % colors.length], links);
  });

  const filled = new Set(state.towers.map((tower) => tower.slotId));
  for (const slot of level.slots) drawSlot(ctx, slot, level.tile, slot.id === selectedId, filled.has(slot.id));
  if (level.id === 'age32') drawBayLabels(ctx);
  drawPlacementRange(ctx, level, state, selectedId, armedId);

  for (const tower of state.towers) {
    const slot = level.slots.find((item) => item.id === tower.slotId);
    const help = level.helpers.find((item) => item.id === tower.helperId);
    if (!slot || !help) continue;
    if (help.kind === 'slow') {
      const range = tower.rank && help.up?.range ? help.up.range : help.range;
      const pulse = (state.time * 1.4) % 1;
      ctx.strokeStyle = 'rgba(232, 196, 90, ' + (0.55 - pulse * 0.4) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, range * (0.35 + pulse * 0.65), 0, Math.PI * 2);
      ctx.stroke();
      if (slot.id === selectedId) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(255, 220, 120, 0.8)';
        ctx.beginPath();
        ctx.arc(slot.x, slot.y, range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    drawHelper(ctx, state, tower, slot, help, level);
    if (tower.rank) drawStar(ctx, slot.x + 8, slot.y - 16, 3, '#ffe08a');
  }

  for (const drop of state.drops) {
    ctx.fillStyle = '#f5c20e';
    ctx.fillRect(drop.x - 3, drop.y - 3, 6, 6);
    ctx.fillStyle = '#fff6c8';
    ctx.fillRect(drop.x - 1, drop.y - 1, 2, 2);
  }

  const actors = state.enemies.map((enemy) => {
    const at = pointAlong(level.points, enemy.dist);
    return { y: at.y, draw: () => drawEnemy(ctx, enemy, at, level.tile, state.time) };
  });
  actors.push({
    y: state.hero.y,
    draw: () => drawHero(ctx, state, level, !selectedId || selectedId === 'hero'),
  });
  actors.push({
    y: level.cake.y,
    draw: () => drawCake(ctx, level, state),
  });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  for (const shot of state.shots) {
    const hop = shot.kind === 'block' || shot.kind === 'pierce' || shot.kind === 'spark'
      ? Math.sin(Math.min(1, (shot.flown || 0) / (shot.span || 80)) * Math.PI) * 26
      : 0;
    const sy = shot.y - hop;
    if (shot.kind === 'bolt' || shot.kind === 'owl') {
      ctx.fillStyle = shot.kind === 'owl' ? '#c4843a' : '#f2d15a';
      ctx.fillRect(shot.x - 2, sy - 2, 4, 4);
      ctx.fillStyle = shot.kind === 'owl' ? '#fff6e0' : '#fff8c8';
      ctx.fillRect(shot.x - 1, sy - 1, 2, 2);
    } else if (shot.kind === 'lasso') {
      ctx.strokeStyle = '#c47a32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shot.ox, shot.oy);
      ctx.quadraticCurveTo((shot.ox + shot.x) / 2, (shot.oy + sy) / 2 - 12, shot.x, sy);
      ctx.stroke();
      ctx.strokeStyle = '#f0d090';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(shot.x, sy, 7, 4, state.time * 6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shot.kind === 'spark') {
      ctx.fillStyle = '#6b3a8c';
      ctx.fillRect(shot.x - 3, sy - 3, 6, 6);
      ctx.fillStyle = '#ffe14a';
      ctx.fillRect(shot.x - 1, sy - 1, 2, 2);
      ctx.fillRect(shot.x - 5, sy, 2, 2);
      ctx.fillRect(shot.x + 3, sy, 2, 2);
      ctx.fillRect(shot.x, sy - 5, 2, 2);
    } else if (shot.kind === 'block' || shot.kind === 'pierce') {
      const bricks = shot.kind === 'pierce' ? [[-6, -2, '#e23b3b'], [2, 2, '#f5c20e'], [-1, -8, '#3a7bd5']] : [[-5, -5, '#f5c20e']];
      for (const [ox, oy, color] of bricks) {
        ctx.fillStyle = '#2a1c14';
        ctx.fillRect(shot.x + ox, sy + oy, 8, 8);
        ctx.fillStyle = color;
        ctx.fillRect(shot.x + ox + 1, sy + oy + 1, 6, 6);
      }
    } else {
      ctx.fillStyle = '#fff6d0';
      ctx.fillRect(shot.x - 2, shot.y - 2, 4, 4);
    }
  }

  for (const fx of state.fx) {
    if (fx.kind === 'roar') {
      ctx.strokeStyle = 'rgba(190, 230, 90, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, Math.max(6, fx.r * (1 - fx.life / 0.35)), 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'puff' || fx.kind === 'smoke') {
      const rise = (0.8 - fx.life) * 10;
      ctx.fillStyle = 'rgba(90, 90, 90, 0.55)';
      ctx.fillRect(fx.x - 2, fx.y - rise, 4, 3);
      ctx.fillRect(fx.x + 2, fx.y - rise - 4, 3, 3);
    } else if (fx.kind === 'crumb') {
      ctx.fillStyle = fx.color || '#e2b15c';
      ctx.fillRect(Math.round(fx.x), Math.round(fx.y), 2, 2);
    } else if (fx.kind === 'chomp') {
      const r = 3 + (0.38 - fx.life) * 10;
      ctx.strokeStyle = 'rgba(255, 246, 230, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, r, 0.3, Math.PI - 0.3);
      ctx.stroke();
    } else if (fx.kind === 'num' || fx.kind === 'coin') {
      ctx.fillStyle = fx.kind === 'coin' ? '#f5c20e' : '#fff6ea';
      ctx.font = '10px Fusion Pixel, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fx.text, fx.x, fx.y - (0.65 - fx.life) * 14);
    } else if (fx.kind === 'door') {
      ctx.strokeStyle = 'rgba(255, 140, 180, 0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(fx.x - 8, fx.y - 16, 16, 20);
      ctx.fillStyle = 'rgba(255, 214, 230, 0.55)';
      ctx.fillRect(fx.x - 6, fx.y - 14, 12, 16);
    } else if (fx.kind === 'heal') {
      ctx.fillStyle = '#9be7a0';
      ctx.font = '10px Fusion Pixel, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('好啦', fx.x, fx.y - 18);
    } else if (fx.kind === 'freeze') {
      ctx.fillStyle = 'rgba(186, 230, 255, ' + (0.35 * fx.life / 0.45).toFixed(3) + ')';
      ctx.fillRect(0, 0, level.mapW, level.mapH);
    }
  }

  const boss = state.enemies.find((enemy) => enemy.boss);
  if (boss) {
    const at = pointAlong(level.points, boss.dist);
    const width = 36;
    ctx.fillStyle = '#2a1c14';
    ctx.fillRect(at.x - width / 2, at.y - 46, width, 4);
    ctx.fillStyle = '#e85d4c';
    ctx.fillRect(at.x - width / 2, at.y - 46, width * Math.max(0, boss.hp / boss.max), 4);
  }
}

const CAKE_SCALE = 1;
const CANDLE_COLORS = ['#f3a0b4', '#7eb6e8', '#e07a68', '#f2c14e', '#9fd4ea'];
const CANDLE_LAYOUT = {
  0: [[-26, -11], [-14, -13], [0, -10], [14, -13], [26, -11]],
  1: [[-6, -12], [6, -14], [16, -12], [24, -11], [32, -9]],
  2: [[6, -11], [14, -13], [22, -12], [28, -10], [34, -8]],
  3: [[14, -10], [20, -12], [26, -11], [32, -9], [36, -7]],
  '-1': [[-18, -6], [-9, -8], [0, -8], [9, -8], [18, -6]],
};

function candlePower(state, index) {
  const already = state.lit || 0;
  if (index < already) return 1;
  if (state.phase === 'won' && index === already) {
    const t = state.time - (state.wonAt || state.time);
    if (t < 0.18) return 0;
    return Math.min(1, (t - 0.18) / 0.5);
  }
  return 0;
}

function drawCake(ctx, level, state) {
  const stage = cakeStage(state.bites, level.cakeHp);
  const x = level.cake.x;
  const foot = level.cake.y;
  ctx.fillStyle = 'rgba(62, 32, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 1, foot - 1, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const img = stage >= 0 ? sheets['cake' + stage] : null;
  if (ready(img)) {
    const w = Math.round(img.naturalWidth * CAKE_SCALE);
    const h = Math.round(img.naturalHeight * CAKE_SCALE);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(x - w / 2), Math.round(foot - h), w, h);
  } else if (stage < 0) {
    ctx.fillStyle = '#f7f4ef';
    ctx.beginPath();
    ctx.ellipse(x, foot - 4, 13, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8b7a4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, foot - 4, 13, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e2b15c';
    for (const [dx, dy] of [[-6, -2], [3, -1], [0, -5], [7, -4], [-2, 0]]) {
      ctx.fillRect(x + dx, foot - 5 + dy, 2, 1);
    }
  }
  const spots = CANDLE_LAYOUT[stage] || CANDLE_LAYOUT[0];
  for (let i = 0; i < 5; i++) {
    const [dx, dy] = spots[i];
    drawCandle(
      ctx,
      x + dx * CAKE_SCALE,
      foot + dy * CAKE_SCALE,
      CANDLE_COLORS[i],
      candlePower(state, i),
      state.time,
      i,
    );
  }
}

const CANDLE_WAX = {
  '#f3a0b4': { hi: '#ffe4ec', mid: '#f3a0b4', lo: '#c56b86', line: '#6e3a42' },
  '#7eb6e8': { hi: '#e7f4ff', mid: '#7eb6e8', lo: '#4d7eae', line: '#3a4e68' },
  '#e07a68': { hi: '#ffd2c6', mid: '#e07a68', lo: '#a84e42', line: '#6a322c' },
  '#f2c14e': { hi: '#fff1c4', mid: '#f2c14e', lo: '#c48a2e', line: '#6e4a22' },
  '#9fd4ea': { hi: '#e9fbff', mid: '#9fd4ea', lo: '#5e98b0', line: '#3c5c68' },
};

function drawCandle(ctx, x, y, color, power, time, index) {
  const wax = CANDLE_WAX[color] || CANDLE_WAX['#f2c14e'];
  const px = Math.round(x);
  const base = Math.round(y);
  ctx.fillStyle = 'rgba(62, 24, 18, 0.6)';
  ctx.fillRect(px - 4, base - 2, 8, 2);
  ctx.fillStyle = wax.line;
  ctx.fillRect(px - 3, base - 14, 7, 13);
  ctx.fillStyle = wax.lo;
  ctx.fillRect(px - 2, base - 13, 5, 11);
  ctx.fillStyle = wax.mid;
  ctx.fillRect(px - 2, base - 13, 5, 3);
  ctx.fillRect(px - 2, base - 7, 5, 2);
  ctx.fillStyle = wax.hi;
  ctx.fillRect(px - 2, base - 13, 2, 10);
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(px, base - 16, 1, 3);
  if (power <= 0) {
    ctx.fillStyle = '#2a1812';
    ctx.fillRect(px, base - 16, 1, 1);
    return;
  }
  const flick = Math.sin(time * 17 + index * 1.7) > 0.2 ? 1 : 0;
  const tip = base - 17 - flick;
  const glow = power < 1 ? 0.28 : 0.42;
  ctx.fillStyle = 'rgba(255, 176, 64, ' + glow + ')';
  ctx.fillRect(px - 2, tip - 1, 5, 6);
  ctx.fillStyle = 'rgba(255, 236, 170, 0.55)';
  ctx.fillRect(px - 1, tip, 3, 4);
  ctx.fillStyle = '#e07020';
  ctx.fillRect(px - 1, tip + 1, 3, 3);
  ctx.fillStyle = '#ffd060';
  ctx.fillRect(px, tip + 1, 1, 3);
  ctx.fillStyle = '#fff6d0';
  ctx.fillRect(px, tip, 1, 2);
  if (power < 1) {
    const spark = Math.sin(time * 28 + index) > 0 ? 2 : -2;
    ctx.fillStyle = '#fff6c0';
    ctx.fillRect(px + spark, tip - 2, 1, 1);
  }
}

function drawPlacementRange(ctx, level, state, selectedId, armedId) {
  const slot = level.slots.find((item) => item.id === selectedId);
  if (!slot) return;
  const tower = state.towers.find((item) => item.slotId === selectedId);
  const help = level.helpers.find((item) => item.id === (tower ? tower.helperId : armedId));
  if (!help) return;
  const range = tower?.rank && help.up?.range ? help.up.range : help.range;
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(255, 220, 120, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(slot.x, slot.y, range, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawHelper(ctx, state, tower, slot, help, level) {
  const img = sheets[tower.helperId];
  const pose = tower.pose || 0;
  const height = DRAW_H[tower.helperId] || level.tile * 1.7;
  const width = ready(img) ? spriteWidth(img, height) : height;
  const footX = slot.x;
  const footY = slot.y + level.tile * 0.45;
  const land = tower.land || 0;
  const hop = land > 0 ? Math.sin((1 - land / 0.22) * Math.PI) * 5 : 0;
  groundShadow(ctx, footX, footY, width);
  ctx.save();
  ctx.translate(footX, footY - hop);
  if (help.kind === 'lasso' && pose > 0) {
    const swing = Math.sin((1 - pose / 0.34) * Math.PI);
    ctx.rotate(swing * 0.45);
    ctx.translate(-8 * swing, -3);
  } else if (help.kind === 'roar' && pose > 0) {
    const open = Math.sin((1 - pose / 0.36) * Math.PI);
    ctx.scale(1 + open * 0.35, 1 - open * 0.08);
  } else if (help.kind === 'door' && pose > 0) {
    const open = Math.sin((1 - pose / 0.34) * Math.PI);
    ctx.scale(1 + open * 0.18, 1 - open * 0.08);
  } else if (help.kind === 'pierce' && pose > 0) {
    const swing = Math.sin((1 - pose / 0.34) * Math.PI);
    ctx.rotate(-swing * 0.5);
    ctx.translate(0, -8 * swing);
  } else if (help.kind === 'slow') {
    const stretch = 1 + Math.sin(state.time * 8 + slot.x) * 0.12;
    const pounce = pose > 0 ? Math.sin((1 - pose / 0.32) * Math.PI) * 10 : 0;
    ctx.translate(0, -pounce);
    ctx.scale(stretch, 1 / stretch);
  }
  if (ready(img)) paintSprite(ctx, img, height);
  ctx.restore();
  if ((tower.mute || 0) > 0) {
    ctx.fillStyle = '#fff6e4';
    ctx.fillRect(slot.x - 7, slot.y - height - 16, 14, 10);
    ctx.fillStyle = '#8d2a22';
    ctx.font = '8px Fusion Pixel, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('会', slot.x, slot.y - height - 8);
  }
  if (help.kind === 'roar' && pose > 0.12) {
    ctx.fillStyle = '#f4f0e4';
    ctx.fillRect(slot.x - 3, slot.y - height * 0.45, 3, 3);
    ctx.fillRect(slot.x + 2, slot.y - height * 0.45, 3, 3);
  }
}

function drawEnemy(ctx, enemy, at, tile, time) {
  const look = enemy.look || enemy.type;
  const img = sheets[look];
  const height = DRAW_H[look] || (enemy.boss ? tile * 2.6 : tile * 1.6);
  const width = ready(img) ? spriteWidth(img, height) : height;
  const floatY = enemy.air ? 8 + Math.sin(time * 7 + enemy.id) * 2 : 0;
  const dance = enemy.boss ? Math.abs(Math.sin(time * 5)) * 2 : 0;
  const foot = at.y + tile * 0.42 - floatY - dance;
  const kick = enemy.flash > 0 ? 2 : 0;
  groundShadow(ctx, at.x, at.y + tile * 0.42, width);
  ctx.save();
  ctx.translate(at.x + kick, foot);
  if (enemy.flash > 0) ctx.scale(1.12, 0.88);
  if (ready(img)) paintSprite(ctx, img, height);
  if (enemy.flash > 0) {
    ctx.fillStyle = 'rgba(255, 246, 230, 0.55)';
    ctx.fillRect(-width * 0.4, -height * 0.82, width * 0.8, height * 0.62);
  }
  ctx.restore();
  if ((enemy.burst || 0) > 0) {
    ctx.fillStyle = '#6e747c';
    ctx.fillRect(at.x - 12, foot - height * 0.45, 4, 2);
    ctx.fillRect(at.x - 16, foot - height * 0.3, 5, 2);
    ctx.fillRect(at.x + 8, foot - height * 0.55, 4, 2);
  }
  if (enemy.cloak && !enemy.revealed) {
    ctx.fillStyle = '#2a241c';
    ctx.font = '11px Fusion Pixel, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', at.x, foot - height - 6);
  }
  if (enemy.slow < 0.95) {
    ctx.fillStyle = '#7eb6e8';
    ctx.fillRect(at.x - 5, foot - 3, 3, 2);
    ctx.fillRect(at.x + 2, foot - 4, 3, 2);
    ctx.fillStyle = '#f4fbff';
    ctx.fillRect(at.x - 4, foot - 4, 1, 1);
    ctx.fillRect(at.x + 3, foot - 5, 1, 1);
  }
  if (enemy.ice) {
    ctx.fillStyle = 'rgba(170, 220, 255, 0.42)';
    ctx.fillRect(at.x - height * 0.34, foot - height, height * 0.68, height);
    ctx.fillStyle = '#f4fbff';
    ctx.fillRect(at.x - 3, foot - height - 4, 2, 2);
    ctx.fillRect(at.x + 4, foot - height + 2, 2, 2);
    ctx.fillRect(at.x - 1, foot - height * 0.45, 2, 2);
  }
  if (enemy.stun > 0 || enemy.rope > 0) {
    ctx.strokeStyle = '#e7c48a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(at.x, foot - height * 0.45, height * 0.32, height * 0.22, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff3a0';
    ctx.fillRect(at.x - 6 + Math.cos(time * 10) * 8, foot - height - 2, 2, 2);
    ctx.fillRect(at.x + 4 + Math.sin(time * 10) * 6, foot - height + 1, 2, 2);
  }
  if (!ready(img)) {
    ctx.fillStyle = enemy.boss ? '#f3a0c0' : '#c04030';
    ctx.fillRect(at.x - 6, at.y - 12, 12, 12);
  }
  hpBar(ctx, at.x, foot - height - 3, enemy.hp, enemy.max, enemy.boss ? tile * 1.8 : tile);
}

export function fitMap(viewW, viewH, level, top, bottom) {
  const availW = viewW;
  const availH = Math.max(80, viewH - top - bottom);
  let scale = Math.floor(Math.min(availW / level.mapW, availH / level.mapH));
  if (scale < 1) scale = 1;
  const ox = Math.floor((availW - level.mapW * scale) / 2);
  const oy = top + Math.floor((availH - level.mapH * scale) / 2);
  return { w: viewW, h: viewH, scale, ox, oy };
}

export function screenToMap(px, py, view) {
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
