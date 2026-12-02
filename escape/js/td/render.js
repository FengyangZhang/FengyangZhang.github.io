/** Map, foam path, slots, and actors. The path is not part of the background. */

import { pointAlong } from './layout.js';

const FOAM = ['#e7c99a', '#dcb888', '#d2ae78', '#edd4a8', '#e0c090', '#c9a56e'];

const sheets = {};

function load(src) {
  const img = new Image();
  img.src = src;
  return img;
}

export function loadArt() {
  const files = {
    map: 'sprites/td/map.png',
    hero: 'sprites/toddler.png',
    cowboy: 'sprites/td/cowboy.png',
    dino: 'sprites/td/dino.png',
    slinky: 'sprites/td/slinky.png',
    crab: 'sprites/td/crab.png',
    clown: 'sprites/td/clown.png',
    soldier: 'sprites/td/soldier.png',
    bear: 'sprites/td/bear.png',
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

function blit(ctx, img, x, y, height) {
  if (!ready(img)) return;
  const width = Math.round(img.naturalWidth * (height / img.naturalHeight));
  ctx.drawImage(img, Math.round(x - width / 2), Math.round(y - height), width, height);
}

function drawHero(ctx, state, level, showRange) {
  const sheet = sheets.hero;
  const hero = state.hero;
  const tile = level.tile;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 220, 140, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(hero.x, hero.y + 1, tile * 0.42, tile * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (showRange) {
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = 'rgba(255, 236, 160, 0.9)';
    ctx.beginPath();
    ctx.arc(hero.x, hero.y, level.hero.range, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
  if (!ready(sheet)) return;
  const row = { down: 0, left: 1, right: 2, up: 3 }[hero.facing] ?? 0;
  const col = hero.dest ? [1, 2, 3, 2][Math.floor(state.time * 8) % 4] : 0;
  const dh = tile * 2.2;
  const dw = dh * (24 / 50);
  ctx.drawImage(sheet, col * 24, row * 50, 24, 50, Math.round(hero.x - dw / 2), Math.round(hero.y - dh + 2), dw, dh);
}

function hpBar(ctx, x, y, hp, max, width) {
  ctx.fillStyle = '#2a1c14';
  ctx.fillRect(x - width / 2, y, width, 3);
  ctx.fillStyle = hp / max > 0.4 ? '#7dce6a' : '#e85d4c';
  ctx.fillRect(x - width / 2, y, width * Math.max(0, hp / max), 3);
}

export function drawWorld(ctx, view, level, state, selectedId) {
  const { scale, ox, oy } = view;
  const dpr = view.dpr || 1;
  const wobble = state.shake > 0 ? Math.round(Math.sin(state.time * 48) * 3) : 0;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#8d5a32';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox + wobble, dpr * oy);
  ctx.imageSmoothingEnabled = false;

  if (ready(sheets.map)) ctx.drawImage(sheets.map, 0, 0);
  else {
    ctx.fillStyle = '#c4a06a';
    ctx.fillRect(0, 0, level.mapW, level.mapH);
  }

  const keys = new Set(level.cells.map((cell) => cell.x + ',' + cell.y));
  level.cells.forEach((cell, index) => {
    const links = {
      n: keys.has(cell.x + ',' + (cell.y - 1)),
      s: keys.has(cell.x + ',' + (cell.y + 1)),
      w: keys.has((cell.x - 1) + ',' + cell.y),
      e: keys.has((cell.x + 1) + ',' + cell.y),
    };
    drawFoam(ctx, cell, level.tile, FOAM[index % FOAM.length], links);
  });

  const filled = new Set(state.towers.map((tower) => tower.slotId));
  for (const slot of level.slots) drawSlot(ctx, slot, level.tile, slot.id === selectedId, filled.has(slot.id));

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
    const stand = level.tile * 1.8;
    blit(ctx, sheets[tower.helperId], slot.x, slot.y + level.tile * 0.45, stand);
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
    return { y: at.y, draw: () => drawEnemy(ctx, enemy, at, level.tile) };
  });
  actors.push({
    y: state.hero.y,
    draw: () => drawHero(ctx, state, level, !selectedId || selectedId === 'hero'),
  });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  for (const shot of state.shots) {
    if (shot.kind === 'lasso') {
      ctx.strokeStyle = '#c47a32';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(shot.ox, shot.oy);
      ctx.quadraticCurveTo((shot.ox + shot.x) / 2, (shot.oy + shot.y) / 2 - 10, shot.x, shot.y);
      ctx.stroke();
      ctx.strokeStyle = '#f0d090';
      ctx.beginPath();
      ctx.arc(shot.x, shot.y, 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shot.kind === 'block') {
      ctx.fillStyle = '#2a1c14';
      ctx.fillRect(shot.x - 4, shot.y - 4, 8, 8);
      ctx.fillStyle = '#f5c20e';
      ctx.fillRect(shot.x - 3, shot.y - 3, 6, 6);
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
    } else if (fx.kind === 'num' || fx.kind === 'coin') {
      ctx.fillStyle = fx.kind === 'coin' ? '#f5c20e' : '#fff6ea';
      ctx.font = '10px Fusion Pixel, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fx.text, fx.x, fx.y - (0.65 - fx.life) * 14);
    } else if (fx.kind === 'heal') {
      ctx.fillStyle = '#9be7a0';
      ctx.font = '10px Fusion Pixel, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('好啦', fx.x, fx.y - 18);
    }
  }

  drawCakeCandles(ctx, level, state);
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

function drawCakeCandles(ctx, level, state) {
  const total = level.cakeHp;
  const lit = Math.max(0, Math.min(total, state.candles));
  const cx = level.cake.x;
  const base = level.cake.y;
  ctx.fillStyle = '#f4efe6';
  ctx.beginPath();
  ctx.ellipse(cx, base + 6, 30, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0b4c4';
  ctx.fillRect(cx - 22, base - 10, 44, 16);
  ctx.fillStyle = '#fff8f2';
  ctx.fillRect(cx - 22, base - 14, 44, 6);
  ctx.fillStyle = '#e7a0b4';
  ctx.fillRect(cx - 22, base - 4, 44, 3);
  const span = 40;
  for (let i = 0; i < total; i++) {
    const x = cx - span / 2 + (i + 0.5) * (span / total);
    ctx.fillStyle = i < lit ? '#fff6ea' : '#d9d0c4';
    ctx.fillRect(x - 2, base - 28, 4, 16);
    ctx.fillStyle = '#6b4228';
    ctx.fillRect(x - 1, base - 30, 2, 3);
    if (i < lit) {
      ctx.fillStyle = '#e07a20';
      ctx.fillRect(x - 2, base - 36, 5, 6);
      ctx.fillStyle = '#fff6c0';
      ctx.fillRect(x - 1, base - 38, 3, 3);
    }
  }
}

function drawEnemy(ctx, enemy, at, tile) {
  const img = sheets[enemy.type];
  const height = enemy.boss ? tile * 3.2 : tile * 1.8;
  const foot = at.y + tile * 0.42;
  blit(ctx, img, at.x, foot, height);
  if (enemy.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(at.x - height / 2, at.y + tile * 0.42 - height, height, height);
  }
  if (!ready(img)) {
    ctx.fillStyle = enemy.boss ? '#f3a0c0' : '#c04030';
    ctx.fillRect(at.x - 6, at.y - 12, 12, 12);
  }
  hpBar(ctx, at.x, at.y + tile * 0.42 - height - 3, enemy.hp, enemy.max, enemy.boss ? tile * 1.8 : tile);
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
