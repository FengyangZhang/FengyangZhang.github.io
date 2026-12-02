import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  SLOTS,
  WAYPOINTS,
  countTurns,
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
  assert.equal(state.coins, coins + 7);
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

test('standing still loses the cake', () => {
  const state = play(() => {});
  assert.equal(state.phase, 'lost');
});

test('a sensible defense keeps the cake', () => {
  const state = fresh();
  assert.equal(placeTower(state, LEVEL1, 'f', 'dino'), true);
  assert.equal(placeTower(state, LEVEL1, 'd', 'slinky'), true);
  assert.equal(placeTower(state, LEVEL1, 'l', 'cowboy'), true);
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 8000) {
    if (state.phase === 'build') startWave(state, LEVEL1);
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead) {
      const at = pointAlong(LEVEL1.points, Math.max(0, lead.dist - 24));
      moveHero(state, LEVEL1, at.x, at.y + 8);
    }
    step(state, LEVEL1, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'won', 'bites left ' + state.bites + ' wave ' + state.wave);
  assert.ok(state.bites > 0);
  assert.ok(state.wonAt > 0);
});

test('service worker caches the tower defense', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'js/td/ui.js'), 'utf8');
  assert.match(sw, /xingzhu-escape-v21/);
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
