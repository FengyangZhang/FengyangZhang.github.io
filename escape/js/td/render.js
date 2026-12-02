/** Map, foam path, slots, and actors. The path is not part of the background. */

import { pointAlong } from './layout.js';

const FOAM = ['#e85d4c', '#f09a12', '#f2d230', '#6fbe73', '#5b8def', '#b07be0'];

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
  const x = cell.x * tile + 1;
  const y = cell.y * tile + 1;
  const s = tile - 2;
  ctx.fillStyle = color;
  roundRect(ctx, x, y, s, s, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.fillRect(x + 2, y + 2, s - 4, 2);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x + 2, y + s - 3, s - 4, 2);
  ctx.fillStyle = color;
  if (links.n) ctx.fillRect(x + 5, y - 2, s - 10, 4);
  if (links.s) ctx.fillRect(x + 5, y + s - 2, s - 10, 4);
  if (links.w) ctx.fillRect(x - 2, y + 5, 4, s - 10);
  if (links.e) ctx.fillRect(x + s - 2, y + 5, 4, s - 10);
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

function drawHero(ctx, state) {
  const sheet = sheets.hero;
  const hero = state.hero;
  if (!ready(sheet)) return;
  const row = { down: 0, left: 1, right: 2, up: 3 }[hero.facing] ?? 0;
  const col = hero.dest ? [1, 2, 3, 2][Math.floor(state.time * 8) % 4] : 0;
  const scale = 0.82;
  const dw = 24 * scale;
  const dh = 50 * scale;
  ctx.drawImage(sheet, col * 24, row * 50, 24, 50, Math.round(hero.x - dw / 2), Math.round(hero.y - dh + 2), dw, dh);
}

function drawCake(ctx, level, state) {
  const wobble = state.shake > 0 ? Math.sin(state.time * 46) * 3 : 0;
  const x = level.cake.x + wobble;
  const y = level.cake.y;
  ctx.fillStyle = '#6b4228';
  ctx.fillRect(x - 16, y - 6, 32, 8);
  ctx.fillStyle = '#f4d2e8';
  ctx.fillRect(x - 12, y - 16, 24, 12);
  ctx.fillStyle = '#fff6ea';
  ctx.fillRect(x - 12, y - 18, 24, 4);
  const flames = Math.max(0, Math.min(6, state.candles));
  for (let i = 0; i < flames; i++) {
    const cx = x - 10 + i * 4;
    ctx.fillStyle = '#fff1a8';
    ctx.fillRect(cx, y - 23, 2, 4);
  }
}

export function drawWorld(ctx, view, level, state, selectedId) {
  const { scale, ox, oy } = view;
  const dpr = view.dpr || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#1a120c';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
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
    if (help.kind === 'slow' && slot.id === selectedId) {
      const range = tower.rank && help.up?.range ? help.up.range : help.range;
      ctx.strokeStyle = 'rgba(232, 176, 74, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, range, 0, Math.PI * 2);
      ctx.stroke();
    }
    blit(ctx, sheets[tower.helperId], slot.x, slot.y + 6, tower.helperId === 'dino' ? 34 : 30);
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
    return { y: at.y, draw: () => drawEnemy(ctx, enemy, at) };
  });
  actors.push({ y: state.hero.y, draw: () => drawHero(ctx, state) });
  actors.sort((a, b) => a.y - b.y);
  for (const actor of actors) actor.draw();

  for (const shot of state.shots) {
    ctx.fillStyle = shot.kind === 'lasso' ? '#c47a32' : shot.kind === 'block' ? '#f5c20e' : '#fff6d0';
    const size = shot.kind === 'block' ? 5 : 4;
    ctx.fillRect(shot.x - size / 2, shot.y - size / 2, size, size);
  }

  for (const fx of state.fx) {
    if (fx.kind === 'roar') {
      ctx.strokeStyle = 'rgba(120, 180, 70, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.r * (1 - fx.life), 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'puff') {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(fx.x - 4, fx.y - 8, 3, 3);
      ctx.fillRect(fx.x + 3, fx.y - 4, 3, 3);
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

  drawCake(ctx, level, state);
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

function drawEnemy(ctx, enemy, at) {
  const img = sheets[enemy.type];
  const height = enemy.boss ? 46 : enemy.type === 'clown' ? 36 : 28;
  ctx.save();
  if (enemy.flash > 0) ctx.globalAlpha = 0.65;
  blit(ctx, img, at.x, at.y + 4, height);
  if (!ready(img)) {
    ctx.fillStyle = enemy.boss ? '#f3a0c0' : '#888';
    ctx.fillRect(at.x - 6, at.y - 12, 12, 12);
  }
  ctx.restore();
}

export function fitMap(viewW, viewH, level, top, bottom) {
  const availW = viewW;
  const availH = Math.max(80, viewH - top - bottom);
  const scale = Math.max(1, Math.floor(Math.min(availW / level.mapW, availH / level.mapH)));
  const ox = Math.floor((availW - level.mapW * scale) / 2);
  const oy = top + Math.floor((availH - level.mapH * scale) / 2);
  return { w: viewW, h: viewH, scale, ox, oy };
}

export function screenToMap(px, py, view) {
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
