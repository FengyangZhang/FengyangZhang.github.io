import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  SLOTS,
  WAYPOINTS,
  countTurns,
  isBlocked,
  pointAlong,
  tracePath,
} from '../js/td/layout.js';
import { CAMPAIGN, LEVEL1, getLevel } from '../js/td/levels.js';
import {
  blankProgress,
  grantCandle,
  loadProgress,
  saveProgress,
} from '../js/td/progress.js';
import {
  cakeStage,
  createMatch,
  hurt,
  moveHero,
  placeTower,
  sellTower,
  skipBreak,
  startWave,
  step,
  upgradeTower,
} from '../js/td/sim.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fresh() {
  return createMatch(LEVEL1, { intro: false });
}

function holdWave(state) {
  state.phase = 'wave';
  state.queue = [{ type: 'crab', in: 80 }];
}

test('level 1 path winds and slots sit off it', () => {
  assert.equal(CAMPAIGN.length, 5);
  assert.deepEqual(CAMPAIGN.map((level) => level.age), [2, 4, 8, 16, 32]);
  assert.deepEqual(CAMPAIGN.filter((level) => level.implemented).map((level) => level.id), ['age2']);
  assert.equal(getLevel('age4'), null);
  assert.ok(countTurns(WAYPOINTS) >= 8);
  assert.ok(SLOTS.length >= 12 && SLOTS.length <= 14);
  const cells = tracePath(WAYPOINTS);
  assert.deepEqual(cells, LEVEL1.cells);
  const keys = new Set(cells.map((cell) => cell.x + ',' + cell.y));
  for (const slot of SLOTS) assert.equal(keys.has(slot.x + ',' + slot.y), false, slot.id);
  assert.equal(LEVEL1.helpers.length, 3);
  assert.deepEqual(LEVEL1.helpers.map((help) => help.id), ['cowboy', 'dino', 'slinky']);
  assert.deepEqual(Object.keys(LEVEL1.enemies).sort(), ['bear', 'clown', 'crab', 'soldier']);
  assert.equal(LEVEL1.waves.length, 5);
  assert.equal(LEVEL1.waves[4].boss, true);
  assert.equal(LEVEL1.points.length, cells.length);
  assert.ok(LEVEL1.pathLen > 400);
});

test('towers spend coins, upgrade once, and sell', () => {
  const state = fresh();
  assert.equal(placeTower(state, LEVEL1, 'a', 'cowboy'), true);
  assert.equal(state.coins, 110);
  assert.equal(placeTower(state, LEVEL1, 'a', 'dino'), false);
  state.coins = 10;
  assert.equal(upgradeTower(state, LEVEL1, 'a'), false);
  state.coins = 35;
  assert.equal(upgradeTower(state, LEVEL1, 'a'), true);
  assert.equal(upgradeTower(state, LEVEL1, 'a'), false);
  const before = state.coins;
  assert.equal(sellTower(state, LEVEL1, 'a'), true);
  assert.ok(state.coins > before);
  assert.equal(state.towers.length, 0);
});

test('a lasso stun holds an enemy still', () => {
  const state = fresh();
  holdWave(state);
  state.enemies.push({
    id: 7, type: 'crab', dist: 30, hp: 80, max: 80, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  });
  hurt(state, LEVEL1, state.enemies[0], 0, 1.2);
  const before = state.enemies[0].dist;
  step(state, LEVEL1, 0.05);
  assert.equal(state.enemies[0].dist, before);
  assert.ok(state.enemies[0].stun > 0);
});

test('slinky slow cuts travel speed', () => {
  const slot = LEVEL1.slots.find((item) => item.id === 'f');
  let distAt = 0;
  let best = 1e9;
  for (let dist = 0; dist < LEVEL1.pathLen; dist += 4) {
    const at = pointAlong(LEVEL1.points, dist);
    const gap = Math.hypot(at.x - slot.x, at.y - slot.y);
    if (gap < best) {
      best = gap;
      distAt = dist;
    }
  }
  assert.ok(best < 82);
  function run(withTower) {
    const state = fresh();
    holdWave(state);
    state.hero.x = 0;
    state.hero.y = 0;
    if (withTower) assert.equal(placeTower(state, LEVEL1, 'f', 'slinky'), true);
    state.enemies.push({
      id: 3, type: 'crab', dist: distAt, hp: 200, max: 200, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
    });
    for (let i = 0; i < 20; i++) step(state, LEVEL1, 0.05);
    return state.enemies[0].dist - distAt;
  }
  const slowed = run(true);
  const plain = run(false);
  assert.ok(slowed < plain * 0.7, slowed + ' vs ' + plain);
});

test('dino roar hurts every enemy in the circle', () => {
  const slot = LEVEL1.slots.find((item) => item.id === 'f');
  let distAt = 0;
  let best = 1e9;
  for (let dist = 0; dist < LEVEL1.pathLen; dist += 4) {
    const at = pointAlong(LEVEL1.points, dist);
    const gap = Math.hypot(at.x - slot.x, at.y - slot.y);
    if (gap < best) {
      best = gap;
      distAt = dist;
    }
  }
  const state = fresh();
  holdWave(state);
  state.hero.x = 0;
  state.hero.y = 0;
  assert.equal(placeTower(state, LEVEL1, 'f', 'dino'), true);
  state.enemies.push(
    { id: 1, type: 'soldier', dist: distAt, hp: 48, max: 48, flash: 0, stun: 0, slow: 1, skill: 0, boss: false },
    { id: 2, type: 'soldier', dist: distAt + 4, hp: 48, max: 48, flash: 0, stun: 0, slow: 1, skill: 0, boss: false },
  );
  for (let i = 0; i < 30; i++) step(state, LEVEL1, 0.05);
  assert.ok(state.enemies.every((enemy) => enemy.hp < 48));
});

test('coins drop on defeat and the hero picks them up', () => {
  const state = fresh();
  holdWave(state);
  state.enemies.push({
    id: 4, type: 'crab', dist: 20, hp: 1, max: 30, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  });
  const coins = state.coins;
  hurt(state, LEVEL1, state.enemies[0], 5, 0);
  step(state, LEVEL1, 0.05);
  assert.equal(state.drops.length, 1);
  state.phase = 'build';
  moveHero(state, LEVEL1, state.drops[0].x, state.drops[0].y);
  state.hero.x = state.drops[0].x;
  state.hero.y = state.drops[0].y;
  step(state, LEVEL1, 0.05);
  assert.equal(state.drops.length, 0);
  assert.equal(state.coins, coins + LEVEL1.enemies.crab.coins);
});

test('reaching the cake takes a bite and can eat it up', () => {
  const state = fresh();
  assert.equal(state.bites, LEVEL1.cakeHp);
  assert.equal(cakeStage(state.bites, LEVEL1.cakeHp), 0);
  holdWave(state);
  state.enemies.push({
    id: 5, type: 'crab', dist: LEVEL1.pathLen - 1, hp: 40, max: 40, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  });
  step(state, LEVEL1, 0.05);
  assert.equal(state.bites, LEVEL1.cakeHp - 1);
  assert.equal(cakeStage(state.bites, LEVEL1.cakeHp), 1);
  assert.equal(state.phase, 'wave');
  assert.ok(state.fx.some((fx) => fx.kind === 'crumb'));
  assert.ok(state.events.some((event) => event.type === 'chomp'));
  state.bites = 1;
  state.enemies.push({
    id: 6, type: 'crab', dist: LEVEL1.pathLen - 1, hp: 40, max: 40, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  });
  step(state, LEVEL1, 0.05);
  assert.equal(state.bites, 0);
  assert.equal(cakeStage(0, LEVEL1.cakeHp), -1);
  assert.equal(state.phase, 'lost');
  assert.equal(createMatch(LEVEL1, { intro: false }).bites, LEVEL1.cakeHp);
  assert.deepEqual([5, 4, 3, 2, 1, 0].map((bites) => cakeStage(bites, 5)), [0, 1, 2, 3, 3, -1]);
});

test('clearing the last wave wins', () => {
  const state = fresh();
  state.phase = 'wave';
  state.wave = LEVEL1.waves.length - 1;
  state.queue = [];
  state.enemies = [];
  step(state, LEVEL1, 0.05);
  assert.equal(state.phase, 'won');
});

test('the bear heals a nearby toy', () => {
  const state = fresh();
  holdWave(state);
  state.enemies.push(
    { id: 8, type: 'bear', dist: 120, hp: 800, max: 860, flash: 0, stun: 0, slow: 1, skill: 0, boss: true },
    { id: 9, type: 'crab', dist: 120, hp: 10, max: 30, flash: 0, stun: 0, slow: 1, skill: 0, boss: false },
  );
  step(state, LEVEL1, 0.05);
  const crab = state.enemies.find((enemy) => enemy.id === 9);
  assert.ok(crab.hp > 10);
});

test('candle progress round-trips through storage', () => {
  const memory = {
    value: null,
    getItem() { return this.value; },
    setItem(_key, value) { this.value = value; },
  };
  const progress = blankProgress();
  assert.equal(grantCandle(progress, 'age2'), true);
  assert.equal(grantCandle(progress, 'age2'), false);
  saveProgress(memory, progress);
  const loaded = loadProgress(memory);
  assert.deepEqual(loaded.candles, ['age2']);
  assert.deepEqual(loadProgress({ getItem() { return '{'; } }).candles, []);
});

function play(policy) {
  const state = fresh();
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 8000) {
    if (state.phase === 'build') startWave(state, LEVEL1);
    policy(state);
    step(state, LEVEL1, 0.05);
    guard += 1;
  }
  return state;
}

test('waves introduce one kind at a time and leave a pause', () => {
  const kinds = LEVEL1.waves.map((wave) => [...new Set(wave.groups.flatMap((group) => (
    Array.from({ length: group.count }, () => group.type)
  )))]);
  assert.deepEqual(kinds[0], ['crab']);
  assert.deepEqual(kinds[1], ['clown']);
  assert.deepEqual(kinds[2], ['soldier']);
  assert.ok(kinds[3].length >= 3);
  assert.equal(LEVEL1.waves[4].boss, true);
  assert.ok(kinds[4].includes('bear') && kinds[4].some((type) => type !== 'bear'));
  const state = fresh();
  startWave(state, LEVEL1);
  const times = state.queue.map((item) => item.in);
  assert.ok(times.every((time, index) => index === 0 || time > times[index - 1]));
  assert.ok(times[times.length - 1] - times[0] > 4);
  const cross = LEVEL1.mapH / LEVEL1.hero.speed;
  assert.ok(cross >= 2 && cross <= 3, String(cross));
});

test('the toddler walks around furniture and stops cleanly', () => {
  const state = fresh();
  moveHero(state, LEVEL1, 36, 470);
  let guard = 0;
  while (state.hero.dest && guard < 500) {
    const cellX = Math.floor(state.hero.x / LEVEL1.tile);
    const cellY = Math.floor(state.hero.y / LEVEL1.tile);
    assert.equal(isBlocked(cellX, cellY), false, cellX + ',' + cellY);
    step(state, LEVEL1, 0.05);
    guard += 1;
  }
  assert.equal(state.hero.dest, null);
  assert.equal(state.hero.mark, null);
  assert.ok(Math.hypot(state.hero.x - 36, state.hero.y - 470) < 3);
  for (const slot of SLOTS) assert.equal(isBlocked(slot.x, slot.y), false, slot.id);
  for (const cell of LEVEL1.cells) assert.equal(isBlocked(cell.x, cell.y), false);
});

test('a break counts down and skipping pays bonus coins', () => {
  const state = fresh();
  state.phase = 'wave';
  state.wave = 0;
  state.queue = [];
  state.enemies = [];
  step(state, LEVEL1, 0.05);
  assert.equal(state.phase, 'build');
  assert.equal(state.wave, 1);
  assert.ok(state.countdown > 8);
  const coins = state.coins;
  assert.equal(skipBreak(state, LEVEL1), true);
  assert.equal(state.phase, 'wave');
  assert.equal(state.countdown, null);
  assert.equal(state.coins, coins + LEVEL1.skipBonus);
  assert.ok(state.queue.length > 0);
  assert.ok(state.queue.every((item) => item.type === 'clown'));
});

test('standing still loses the cake', () => {
  const state = play(() => {});
  assert.equal(state.phase, 'lost');
  assert.equal(state.bites, 0);
});

test('a sensible defense keeps the cake', () => {
  const state = fresh();
  const camp = pointAlong(LEVEL1.points, LEVEL1.pathLen - 80);
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 20000) {
    if (state.phase === 'build') startWave(state, LEVEL1);
    for (const [slot, id] of [['f', 'dino'], ['d', 'slinky'], ['l', 'cowboy'], ['h', 'dino']]) {
      if (!state.towers.some((tower) => tower.slotId === slot)) placeTower(state, LEVEL1, slot, id);
    }
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead && lead.dist > LEVEL1.pathLen - 260) {
      const at = pointAlong(LEVEL1.points, Math.max(0, lead.dist - 30));
      moveHero(state, LEVEL1, at.x, at.y + 12);
    } else {
      moveHero(state, LEVEL1, camp.x, camp.y + 14);
    }
    step(state, LEVEL1, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'won', 'bites left ' + state.bites + ' wave ' + state.wave);
  assert.ok(state.bites >= 2 && state.bites <= 4, 'bites left ' + state.bites);
  assert.ok(state.wonAt > 0);
});

test('service worker caches the tower defense', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'js/td/ui.js'), 'utf8');
  assert.match(sw, /xingzhu-escape-v22/);
  assert.match(ui, /蛋糕被吃光啦/);
  for (const file of [
    'js/td/main.js',
    'js/td/sim.js',
    'sprites/td/map.png',
    'sprites/td/cake-0.png',
    'sprites/td/cake-3.png',
    'sprites/toddler.png',
    'css/game.css',
  ]) {
    assert.match(sw, new RegExp(file.replace('.', '\\.')));
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});
