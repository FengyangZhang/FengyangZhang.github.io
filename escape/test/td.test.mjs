import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';

import {
  SLOTS,
  WAYPOINTS,
  countTurns,
  isBlocked,
  pointAlong,
  tracePath,
} from '../js/td/layout.js';
import { CAMPAIGN, GROW, LEVEL1, LEVEL2, getLevel } from '../js/td/levels.js';
import { SLOTS2 } from '../js/td/level2.js';
import {
  blankProgress,
  grantCandle,
  loadProgress,
  saveProgress,
} from '../js/td/progress.js';
import {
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
  assert.deepEqual(CAMPAIGN.filter((level) => level.implemented).map((level) => level.id), ['age2', 'age4']);
  assert.equal(getLevel('age4'), LEVEL2);
  assert.equal(getLevel('age8'), null);
  assert.ok(countTurns(WAYPOINTS) >= 8);
  assert.ok(SLOTS.length >= 20 && SLOTS.length <= 26);
  const cells = tracePath(WAYPOINTS);
  assert.deepEqual(cells, LEVEL1.cells);
  const keys = new Set(cells.map((cell) => cell.x + ',' + cell.y));
  for (const slot of SLOTS) assert.equal(keys.has(slot.x + ',' + slot.y), false, slot.id);
  assert.equal(LEVEL1.helpers.length, 3);
  assert.deepEqual(LEVEL1.helpers.map((help) => help.id), ['cowboy', 'dino', 'slinky']);
  assert.deepEqual(LEVEL1.helpers.map((help) => help.blurb), [
    '套索定住一只玩具',
    '大吼一声，震伤一片',
    '弹簧缠住，让玩具变慢',
  ]);
  assert.equal(LEVEL1.enemies.crab.trait, '跑得飞快');
  assert.equal(LEVEL1.enemies.bear.trait, '会给同伴回血，还会叫螃蟹来帮忙');
  assert.deepEqual(Object.keys(LEVEL1.enemies).sort(), ['bear', 'clown', 'clownSoft', 'crab', 'crabSoft', 'dash', 'soldier', 'soldierSoft']);
  assert.equal(LEVEL1.waves.length, 4);
  assert.equal(LEVEL1.waves[3].boss, true);
  assert.equal(LEVEL1.points.length, cells.length);
  assert.ok(LEVEL1.pathLen > 400);
});

test('towers spend coins, upgrade once, and sell', () => {
  const state = fresh();
  assert.equal(placeTower(state, LEVEL1, 'a', 'cowboy'), true);
  assert.equal(state.coins, LEVEL1.coins - 50);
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

test('one toy at the cake loses the level', () => {
  const state = fresh();
  assert.equal(state.bites, LEVEL1.cakeHp);
  holdWave(state);
  state.enemies.push({
    id: 5, type: 'crab', dist: LEVEL1.pathLen - 1, hp: 400, max: 400, flash: 0, stun: 0, slow: 1, rope: 0, skill: 0, boss: false,
  });
  step(state, LEVEL1, 0.05);
  assert.equal(state.phase, 'lost');
  assert.ok(state.fx.some((fx) => fx.kind === 'chomp' || fx.kind === 'crumb'));
  assert.ok(state.events.some((event) => event.type === 'chomp' || event.type === 'fail'));
});

test('a hit does not stop an enemy', () => {
  const state = fresh();
  holdWave(state);
  state.enemies.push({
    id: 11, type: 'crab', dist: 40, hp: 400, max: 400, flash: 0, stun: 0, rope: 0, slow: 1, skill: 0, boss: false,
  });
  hurt(state, LEVEL1, state.enemies[0], 8, 0);
  const before = state.enemies[0].dist;
  step(state, LEVEL1, 0.05);
  const moved = state.enemies[0].dist - before;
  assert.ok(Math.abs(moved - LEVEL1.enemies.crab.speed * 0.05) < 1.5, String(moved));
  assert.equal(state.enemies[0].stun, 0);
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
  assert.deepEqual(kinds[0], ['crabSoft']);
  assert.deepEqual(kinds[1], ['clownSoft']);
  assert.deepEqual(kinds[2], ['soldierSoft']);
  assert.equal(LEVEL1.waves[3].boss, true);
  assert.ok(kinds[3].includes('bear') && kinds[3].some((type) => type !== 'bear'));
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

test('skipping the countdown starts the wave and pays nothing', () => {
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
  assert.equal(state.coins, coins);
  assert.ok(state.queue.length > 0);
  assert.ok(state.queue.every((item) => item.type === 'clownSoft'));
});

test('standing still loses the cake', () => {
  const state = play(() => {});
  assert.equal(state.phase, 'lost');
});

function permutations(items) {
  if (items.length <= 1) return [items.slice()];
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const rest = items.slice(0, i).concat(items.slice(i + 1));
    for (const perm of permutations(rest)) out.push([items[i], ...perm]);
  }
  return out;
}

function affordableLoads() {
  const types = LEVEL1.helpers.map((help) => help.id);
  const cost = Object.fromEntries(LEVEL1.helpers.map((help) => [help.id, help.cost]));
  const bags = [];
  const walk = (start, bag) => {
    if (bag.length === 3) {
      const spent = bag.reduce((sum, id) => sum + cost[id], 0);
      if (spent <= LEVEL1.coins) bags.push(bag.slice());
      return;
    }
    for (let i = start; i < types.length; i++) {
      bag.push(types[i]);
      walk(i, bag);
      bag.pop();
    }
  };
  walk(0, []);
  const unique = [];
  for (const bag of bags) {
    for (const perm of permutations(bag)) {
      const key = perm.join(',');
      if (!unique.some((item) => item.join(',') === key)) unique.push(perm);
    }
  }
  return unique;
}

function slotTriples() {
  const ids = LEVEL1.slots.map((slot) => slot.id);
  const out = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      for (let k = j + 1; k < ids.length; k++) out.push([ids[i], ids[j], ids[k]]);
    }
  }
  return out;
}

test('every affordable three-helper opening loses', async () => {
  const loads = affordableLoads();
  const jobs = [];
  for (const slots of slotTriples()) {
    for (const load of loads) jobs.push({ slots, load });
  }
  const workers = Math.min(4, os.availableParallelism?.() || 4);
  const chunks = Array.from({ length: workers }, () => []);
  jobs.forEach((job, index) => chunks[index % workers].push(job));
  const workerUrl = new URL('./opening-worker.mjs', import.meta.url);
  const parts = await Promise.all(chunks.map((chunk) => new Promise((resolve, reject) => {
    const worker = new Worker(workerUrl, { workerData: { jobs: chunk } });
    worker.on('message', resolve);
    worker.on('error', reject);
  })));
  let wins = 0;
  let best = { wave: 0, phase: 'lost', label: '' };
  for (const part of parts) {
    wins += part.wins;
    if (part.best.wave > best.wave || part.best.phase === 'won') best = part.best;
  }
  assert.equal(wins, 0, 'a three-helper opening won ' + best.label);
  assert.ok(best.wave >= 3 && best.wave <= 4, 'best loss was wave ' + best.wave + ' ' + best.label);
});

test('income for a fifth helper can still win', () => {
  const plan = [
    ['h', 'slinky'], ['k', 'dino'], ['l', 'cowboy'],
    ['f', 'dino'], ['a', 'cowboy'], ['i', 'dino'],
  ];
  const state = fresh();
  state.quiet = true;
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 16000) {
    if (state.phase === 'build') startWave(state, LEVEL1);
    const next = plan[state.towers.length];
    const help = next && LEVEL1.helpers.find((item) => item.id === next[1]);
    if (state.towers.some((tower) => tower.rank < 1) && (!help || state.coins < help.cost)) {
      for (const tower of state.towers) upgradeTower(state, LEVEL1, tower.slotId);
    }
    if (next) placeTower(state, LEVEL1, next[0], next[1]);
    for (const tower of state.towers) upgradeTower(state, LEVEL1, tower.slotId);
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead) {
      const at = pointAlong(LEVEL1.points, Math.max(0, lead.dist - 16));
      moveHero(state, LEVEL1, at.x, at.y + 6);
    }
    step(state, LEVEL1, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'won', 'towers ' + state.towers.length);
  assert.ok(state.towers.length >= 5 && state.towers.length <= 6, 'towers ' + state.towers.length);
});

test('level 2 is the kindergarten and adds one helper', () => {
  assert.equal(getLevel('age4'), LEVEL2);
  assert.equal(LEVEL2.place, '幼儿园');
  assert.equal(LEVEL2.helpers.length, 4);
  assert.deepEqual(LEVEL2.helpers.map((help) => help.id), ['dora', 'copter', 'door', 'cloth']);
  assert.equal(LEVEL1.helpers.length, 3);
  assert.ok(LEVEL2.hero.range > LEVEL1.hero.range);
  assert.equal(LEVEL2.hero.coinMult, 2);
  assert.equal(LEVEL2.waves.length, 4);
  assert.equal(LEVEL2.waves[3].boss, true);
  assert.equal(LEVEL2.breakTime, 9);
  assert.equal(LEVEL2.coins, 150);
  assert.ok(SLOTS2.length >= 20 && SLOTS2.length <= 26);
  const path = new Set(LEVEL2.cells.map((cell) => cell.x + ',' + cell.y));
  for (const slot of SLOTS2) {
    assert.equal(path.has(slot.x + ',' + slot.y), false, slot.id);
    assert.equal(LEVEL2.blocked.has(slot.x + ',' + slot.y), false, slot.id);
  }
  assert.deepEqual(Object.keys(LEVEL2.enemies).sort(), ['hug', 'line', 'lineSoft', 'runner', 'runnerSoft', 'teach']);
  assert.equal(LEVEL2.enemies.teach.boss, true);
  assert.equal(LEVEL2.enemies.teach.summon, 'runner');
  assert.equal(GROW.age4.fromAge, '两岁');
  assert.equal(GROW.age4.toAge, '四岁');
});

test('the four-year-old picks up double coins', () => {
  const state = createMatch(LEVEL2, { intro: false, quiet: true });
  state.drops.push({ x: state.hero.x, y: state.hero.y, value: 4 });
  step(state, LEVEL2, 0.05);
  assert.equal(state.coins, LEVEL2.coins + 8);
});

test('every affordable three-helper opening loses on level 2', async () => {
  const loads = affordableLoadsFor(LEVEL2);
  const ids = LEVEL2.slots.map((slot) => slot.id);
  const jobs = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      for (let k = j + 1; k < ids.length; k++) {
        for (const load of loads) jobs.push({ slots: [ids[i], ids[j], ids[k]], load });
      }
    }
  }
  const workers = Math.min(4, os.availableParallelism?.() || 4);
  const chunks = Array.from({ length: workers }, () => []);
  jobs.forEach((job, index) => chunks[index % workers].push(job));
  const workerUrl = new URL('./opening-worker.mjs', import.meta.url);
  const parts = await Promise.all(chunks.map((chunk) => new Promise((resolve, reject) => {
    const worker = new Worker(workerUrl, { workerData: { levelId: 'age4', jobs: chunk } });
    worker.on('message', resolve);
    worker.on('error', reject);
  })));
  let wins = 0;
  let best = { wave: 0, phase: 'lost', label: '' };
  for (const part of parts) {
    wins += part.wins;
    if (part.best.wave > best.wave || part.best.phase === 'won') best = part.best;
  }
  assert.equal(wins, 0, 'a three-helper opening won ' + best.label);
  assert.ok(best.wave >= 3 && best.wave <= 4, 'best loss was wave ' + best.wave + ' ' + best.label);
});

test('income for more helpers can clear the kindergarten', () => {
  const plan = [
    ['g', 'cloth'], ['n', 'dora'], ['u', 'copter'],
    ['w', 'door'], ['p', 'dora'], ['d', 'copter'],
  ];
  const state = createMatch(LEVEL2, { intro: false, quiet: true });
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 16000) {
    if (state.phase === 'build') startWave(state, LEVEL2);
    const next = plan[state.towers.length];
    const help = next && LEVEL2.helpers.find((item) => item.id === next[1]);
    if (help && state.coins >= help.cost) placeTower(state, LEVEL2, next[0], next[1]);
    else for (const tower of state.towers) upgradeTower(state, LEVEL2, tower.slotId);
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead) {
      const at = pointAlong(LEVEL2.points, Math.max(0, lead.dist - 16));
      moveHero(state, LEVEL2, at.x, at.y + 6);
    }
    step(state, LEVEL2, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'won', 'towers ' + state.towers.length);
  assert.ok(state.towers.length >= 5 && state.towers.length <= 6, 'towers ' + state.towers.length);
});

function affordableLoadsFor(level) {
  const types = level.helpers.map((help) => help.id);
  const cost = Object.fromEntries(level.helpers.map((help) => [help.id, help.cost]));
  const bags = [];
  const walk = (start, bag) => {
    if (bag.length === 3) {
      const spent = bag.reduce((sum, id) => sum + cost[id], 0);
      if (spent <= level.coins) bags.push(bag.slice());
      return;
    }
    for (let i = start; i < types.length; i++) {
      bag.push(types[i]);
      walk(i, bag);
      bag.pop();
    }
  };
  walk(0, []);
  const unique = [];
  for (const bag of bags) {
    for (const perm of permutations(bag)) {
      const key = perm.join(',');
      if (!unique.some((item) => item.join(',') === key)) unique.push(perm);
    }
  }
  return unique;
}

test('service worker caches the tower defense', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'js/td/ui.js'), 'utf8');
  assert.match(sw, /xingzhu-escape-v31/);
  assert.match(sw, /toddler-idle\.png/);
  assert.match(ui, /蛋糕被吃光啦/);
  for (const file of [
    'js/td/main.js',
    'js/td/sim.js',
    'sprites/td/map.png',
    'sprites/td/cake-0.png',
    'sprites/td/cake-3.png',
    'sprites/toddler.png',
    'sprites/td/map2.png',
    'sprites/td/girl4.png',
    'sprites/td/dora.png',
    'sprites/td/runner.png',
    'sprites/td/teach.png',
    'css/game.css',
  ]) {
    assert.match(sw, new RegExp(file.replace('.', '\\.')));
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});
