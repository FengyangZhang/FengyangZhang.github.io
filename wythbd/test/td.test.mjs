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
import { CAMPAIGN, GROW, LEVEL1, LEVEL2, LEVEL3, LEVEL4, LEVEL5, campaignEnding, getLevel } from '../js/td/levels.js';
import { SLOTS2 } from '../js/td/level2.js';
import { WAYPOINTS4 } from '../js/td/level4.js';
import { WAYPOINTS5 } from '../js/td/level5.js';
import {
  blankProgress,
  grantCandle,
  loadProgress,
  saveProgress,
} from '../js/td/progress.js';
import { jumpLitCount, levelFromQuery, noteSecretTap } from '../js/td/jump.js';
import { playfieldInsets } from '../js/td/render.js';
import { BGM_MUTE_KEY, LEVEL_BGM, VICTORY_BGM, createBgm } from '../js/td/bgm.js';
import { spawnBounds, spawnGate, hitsSlot } from '../js/td/spawn.js';
import {
  createMatch,
  hurt,
  joystickVector,
  mapTapKind,
  moveHero,
  steerHero,
  placeTower,
  dismissUnlock,
  levelNumber,
  levelSkills,
  retryWave,
  sellTower,
  skipBreak,
  startWave,
  step,
  towerHaste,
  upgradeTower,
  useRage,
  useSkill,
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
  assert.deepEqual(CAMPAIGN.filter((level) => level.implemented).map((level) => level.id), ['age2', 'age4', 'age8', 'age16', 'age32']);
  assert.equal(getLevel('age4'), LEVEL2);
  assert.equal(getLevel('age8'), LEVEL3);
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
    '缠住玩具，还咬一口',
  ]);
  assert.equal(LEVEL1.enemies.crab.trait, '跑得飞快');
  assert.equal(LEVEL1.enemies.bear.trait, '会给同伴回血，还会叫螃蟹来帮忙');
  assert.deepEqual(Object.keys(LEVEL1.enemies).sort(), ['bear', 'clown', 'clownSoft', 'crab', 'crabSoft', 'soldier', 'soldierSoft']);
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

test('a boss hold is short and cannot be chained', () => {
  const state = fresh();
  holdWave(state);
  state.enemies.push({
    id: 8, type: 'bear', dist: 80, hp: 800, max: 800, flash: 0, stun: 0, rope: 0, slow: 1, skill: 9, boss: true, holdImmune: 0, summons: 0,
  });
  const bear = state.enemies[0];
  hurt(state, LEVEL1, bear, 0, 1);
  assert.ok(bear.stun > 0.3 && bear.stun < 0.45, String(bear.stun));
  const held = bear.dist;
  step(state, LEVEL1, 0.05);
  assert.equal(bear.dist, held);
  while (bear.stun > 0) step(state, LEVEL1, 0.05);
  const walked = bear.dist;
  hurt(state, LEVEL1, bear, 0, 1);
  assert.equal(bear.stun, 0);
  step(state, LEVEL1, 0.05);
  assert.ok(bear.dist > walked);
  while (bear.holdImmune > 0) step(state, LEVEL1, 0.05);
  hurt(state, LEVEL1, bear, 0, 1);
  assert.ok(bear.stun > 0.3 && bear.stun < 0.45, String(bear.stun));
});

test('coin drops pay exactly 95 percent, carrying the fraction', () => {
  assert.equal(LEVEL1.coins, 150);
  assert.equal(LEVEL1.enemies.crab.coins, 10);
  assert.equal(LEVEL1.enemies.soldier.coins, 7);
  assert.equal(LEVEL1.enemies.clown.coins, 14);
  assert.equal(LEVEL1.enemies.bear.coins, 21);
  assert.equal(LEVEL2.enemies.runner.coins, 9);
  assert.equal(LEVEL5.enemies.blame.coins, 12);
  assert.equal(LEVEL5.enemies.deadline.coins, 21);
  const state = fresh();
  holdWave(state);
  const before = state.coins;
  function drop(type) {
    state.enemies = [{
      id: 9, type, dist: 20, hp: 1, max: 30, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
    }];
    hurt(state, LEVEL1, state.enemies[0], 5, 0);
    step(state, LEVEL1, 0.05);
    state.phase = 'build';
    state.hero.x = state.drops[0].x;
    state.hero.y = state.drops[0].y;
    step(state, LEVEL1, 0.05);
    state.phase = 'wave';
  }
  drop('crab');
  drop('crab');
  drop('crab');
  const paid = state.coins - before;
  const exact = 10 * 0.95 * 3;
  assert.equal(paid, Math.floor(exact));
  assert.ok(Math.abs(state.coinFrac - (exact - paid)) < 1e-6, state.coinFrac);
  assert.ok(Math.abs(paid + state.coinFrac - exact) < 1e-6);
});

test('level 1 has no active skill', () => {
  const state = fresh();
  assert.equal(levelNumber(LEVEL1), 1);
  assert.equal(levelSkills(LEVEL1).freeze, false);
  assert.equal(levelSkills(LEVEL1).group, false);
  assert.equal(levelSkills(LEVEL1).berserk, false);
  assert.equal(state.skill, 'none');
  assert.equal(state.rage, 'none');
  assert.equal(state.unlock, null);
  holdWave(state);
  assert.equal(useSkill(state), false);
  assert.equal(useRage(state), false);
  assert.equal(state.skill, 'none');
});

test('the girl skill freezes a boss for 3 seconds', () => {
  const state = createMatch(LEVEL2, { intro: false, quiet: true });
  assert.equal(levelSkills(LEVEL2).freeze, true);
  assert.equal(state.skill, 'ready');
  assert.equal(state.unlock.name, '定身');
  assert.equal(state.unlock.text, '所有敌人定住3秒（每关一次）');
  assert.equal(dismissUnlock(state), true);
  assert.equal(state.unlock, null);
  state.phase = 'wave';
  state.queue = [{ type: 'runner', in: 80 }];
  state.enemies.push({
    id: 8, type: 'teach', dist: 40, hp: 500, max: 500, flash: 0, stun: 0, rope: 0, slow: 1, skill: 30, boss: true, holdImmune: 3, summons: 0, ice: 0,
  });
  const boss = state.enemies[0];
  assert.equal(useSkill(state), true);
  assert.equal(boss.holdImmune, 0);
  assert.ok(boss.stun >= 2.9, String(boss.stun));
  const held = boss.dist;
  for (let i = 0; i < 50; i++) step(state, LEVEL2, 0.05);
  assert.equal(boss.dist, held);
  assert.equal(useSkill(state), false);
  for (let i = 0; i < 20; i++) step(state, LEVEL2, 0.05);
  assert.equal(state.skill, 'spent');
  assert.ok(boss.dist > held);
  assert.equal(useSkill(state), false);
  assert.equal(levelSkills(LEVEL3).freeze, true);
});

test('a wave retry restores the skill charge from before that wave', () => {
  const state = createMatch(LEVEL2, { intro: false, quiet: true });
  assert.equal(useSkill(state), false);
  assert.equal(startWave(state, LEVEL2), true);
  state.enemies.push({
    id: 3, type: 'runner', dist: 10, hp: 40, max: 40, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  });
  assert.equal(useSkill(state), true);
  state.enemies.push({
    id: 4, type: 'runner', dist: LEVEL2.pathLen, hp: 80, max: 80, flash: 0, stun: 0, rope: 0, slow: 1, skill: 0, boss: false,
  });
  step(state, LEVEL2, 0.05);
  assert.equal(state.phase, 'lost');
  assert.equal(retryWave(state), true);
  assert.equal(state.skill, 'ready');
  assert.equal(state.phase, 'build');

  const later = createMatch(LEVEL2, { intro: false, quiet: true });
  later.skill = 'spent';
  assert.equal(startWave(later, LEVEL2), true);
  later.enemies.push({
    id: 5, type: 'runner', dist: LEVEL2.pathLen, hp: 80, max: 80, flash: 0, stun: 0, rope: 0, slow: 1, skill: 0, boss: false,
  });
  step(later, LEVEL2, 0.05);
  assert.equal(retryWave(later), true);
  assert.equal(later.skill, 'spent');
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

test('slinky also bites the toy it slows', () => {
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
  placeTower(state, LEVEL1, 'f', 'slinky');
  state.enemies.push({
    id: 3, type: 'crab', dist: distAt, hp: 200, max: 200, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  });
  for (let i = 0; i < 40; i++) step(state, LEVEL1, 0.05);
  assert.ok(state.enemies[0].hp < 200, String(state.enemies[0].hp));
  assert.equal(LEVEL1.helpers.find((help) => help.id === 'slinky').damage, 11);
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
  assert.equal(state.coins, coins + Math.floor(LEVEL1.enemies.crab.coins * 0.95));
  assert.ok(Math.abs(state.coinFrac - 0.5) < 1e-6);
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

test('the map cake stays bare until the level is won', () => {
  const render = fs.readFileSync(path.join(root, 'js/td/render.js'), 'utf8');
  const cake = render.slice(render.indexOf('function drawCake'), render.indexOf('function drawCandle'));
  assert.match(cake, /if \(state\.phase !== 'won'\) return;/);
  assert.match(cake, /drawCandle\(/);
});

test('the joystick ignores a tiny nudge and steers at full throw', () => {
  assert.deepEqual(joystickVector(3, 2, 40, 0.18), { x: 0, y: 0 });
  const full = joystickVector(40, 0, 40, 0.18);
  assert.ok(full.x > 0.99 && Math.abs(full.y) < 0.001);
  const half = joystickVector(20, 0, 40, 0.18);
  assert.ok(half.x > 0.3 && half.x < 0.5);
  const diagonal = joystickVector(30, 30, 40, 0.18);
  assert.ok(Math.hypot(diagonal.x, diagonal.y) <= 1);
  assert.ok(Math.abs(diagonal.x - diagonal.y) < 0.001);
});

test('steering walks the hero and a released stick stops her', () => {
  const state = fresh();
  state.phase = 'build';
  state.hero.x = 180;
  state.hero.y = 400;
  steerHero(state, LEVEL1, 1, 0);
  for (let i = 0; i < 8; i++) step(state, LEVEL1, 0.05);
  assert.ok(state.hero.x > 220);
  const stopped = state.hero.x;
  steerHero(state, LEVEL1, 0, 0);
  step(state, LEVEL1, 0.2);
  assert.ok(Math.abs(state.hero.x - stopped) < 0.01);
  assert.equal(state.hero.steer, null);
});

test('an empty map tap dismisses and does not walk', () => {
  assert.equal(mapTapKind({}), 'dismiss');
  assert.equal(mapTapKind({ slot: true, enemy: true }), 'slot');
  assert.equal(mapTapKind({ enemy: true }), 'enemy');
  const main = fs.readFileSync(path.join(root, 'js/td/main.js'), 'utf8');
  const down = main.slice(main.indexOf("canvas.addEventListener('pointerdown'"), main.indexOf("canvas.addEventListener('pointerup'"));
  assert.doesNotMatch(down, /moveHero/);
  assert.match(main, /steerHero/);
  assert.match(main, /data-stick/);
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

function leak(state, level) {
  state.enemies.push({
    id: 99,
    type: 'crab',
    dist: level.pathLen - 1,
    hp: 80,
    max: 80,
    flash: 0,
    stun: 0,
    slow: 1,
    rope: 0,
    skill: 0,
    boss: false,
  });
  step(state, level, 0.05);
}

function clearWith(level, plan) {
  const state = createMatch(level, { intro: false, quiet: true });
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 16000) {
    if (state.phase === 'build') startWave(state, level);
    const next = plan[state.towers.length];
    const help = next && level.helpers.find((item) => item.id === next[1]);
    if (help && state.coins >= help.cost) placeTower(state, level, next[0], next[1]);
    else for (const tower of state.towers) upgradeTower(state, level, tower.slotId);
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead) {
      const at = pointAlong(level.points, Math.max(0, lead.dist - 16));
      moveHero(state, level, at.x, at.y + 6);
    }
    step(state, level, 0.05);
    guard += 1;
  }
  return state;
}

test('doing nothing loses the cake', () => {
  const state = createMatch(LEVEL1, { intro: false, quiet: true });
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 8000) {
    if (state.phase === 'build') startWave(state, LEVEL1);
    step(state, LEVEL1, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'lost');
  assert.equal(state.towers.length, 0);
});

test('a plain handful of helpers clears level 1', () => {
  const state = clearWith(LEVEL1, [
    ['a', 'slinky'], ['f', 'dino'], ['h', 'cowboy'], ['k', 'dino'], ['l', 'cowboy'],
  ]);
  assert.equal(state.phase, 'won', 'wave ' + state.wave);
  assert.ok(state.towers.length >= 3 && state.towers.length <= 5, 'towers ' + state.towers.length);
});

test('a plain handful of helpers clears level 2', () => {
  const state = clearWith(LEVEL2, [
    ['g', 'cloth'], ['n', 'dora'], ['u', 'copter'], ['w', 'door'], ['p', 'dora'],
  ]);
  assert.equal(state.phase, 'won', 'wave ' + state.wave);
  assert.ok(state.towers.length >= 3 && state.towers.length <= 5, 'towers ' + state.towers.length);
});

test('level 3 is the magic castle', () => {
  assert.equal(getLevel('age8'), LEVEL3);
  assert.equal(LEVEL3.place, '魔法城堡');
  assert.equal(LEVEL3.age, 8);
  assert.equal(LEVEL3.helpers.length, 5);
  assert.deepEqual(LEVEL3.helpers.map((help) => help.id), ['pupil', 'owl', 'broom', 'pot', 'glass']);
  assert.equal(LEVEL3.waves.length, 4);
  assert.equal(LEVEL3.waves[3].boss, true);
  assert.equal(LEVEL3.enemies.arch.boss, true);
  assert.equal(LEVEL3.enemies.arch.summon, 'ghost');
  assert.equal(LEVEL3.enemies.arch.summonCap, 2);
  assert.equal(LEVEL3.enemies.ghost.hp, 96);
  assert.equal(LEVEL3.enemies.ghostSoft.hp, 140);
  const ghostCount = (wave) => wave.groups
    .filter((group) => group.type === 'ghost' || group.type === 'ghostSoft')
    .reduce((sum, group) => sum + group.count, 0);
  assert.equal(ghostCount(LEVEL3.waves[2]), 9);
  assert.equal(ghostCount(LEVEL3.waves[3]), 8);
  assert.equal(GROW.age8.fromAge, '四岁');
  assert.equal(GROW.age8.toAge, '八岁');
  assert.equal(GROW.age8.to, 'sprites/td/girl8.png');
  const art = new Set(['girl8']);
  for (const help of LEVEL3.helpers) art.add(help.id);
  for (const [type, enemy] of Object.entries(LEVEL3.enemies)) art.add(enemy.look || type);
  for (const wave of LEVEL3.waves) {
    for (const group of wave.groups) {
      const enemy = LEVEL3.enemies[group.type];
      art.add(enemy.look || group.type);
    }
  }
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  for (const name of art) {
    assert.equal(fs.existsSync(path.join(root, 'sprites/td', name + '.png')), true, name);
    assert.match(sw, new RegExp(name + '\\.png'));
  }
});

test('a plain handful of helpers clears level 3', () => {
  const state = clearWith(LEVEL3, [
    ['d', 'glass'], ['b', 'owl'], ['h', 'broom'], ['m', 'pot'], ['w', 'pupil'],
  ]);
  assert.equal(state.phase, 'won', 'wave ' + state.wave + ' towers ' + state.towers.length);
  assert.ok(state.towers.length >= 3 && state.towers.length <= 5, 'towers ' + state.towers.length);
});

function foe(id, type, dist) {
  return {
    id, type, dist, hp: 400, max: 400, flash: 0, stun: 0, rope: 0, slow: 1, skill: 0, boss: false, ice: 0,
  };
}

function shotsAfterWind(level, enemies) {
  const slow = { ...level, hero: { ...level.hero, shotSpeed: 20 } };
  const state = createMatch(slow, { intro: false, quiet: true });
  const at = pointAlong(slow.points, enemies[0].dist);
  state.phase = 'wave';
  state.queue = [{ type: enemies[0].type, in: 80 }];
  state.hero.x = at.x;
  state.hero.y = at.y;
  state.hero.cool = 0;
  state.hero.wind = 0.05;
  state.hero.aim = enemies[0].id;
  state.enemies = enemies;
  step(state, slow, 0.05);
  return state.shots;
}

test('group attack hits two enemies from level 3', () => {
  assert.equal(levelNumber(LEVEL3), 3);
  assert.equal(levelSkills(LEVEL3).group, true);
  assert.equal(levelSkills(LEVEL2).group, false);
  const opened = createMatch(LEVEL3, { intro: false, quiet: true });
  assert.equal(opened.unlock.name, '群体攻击');
  assert.equal(opened.unlock.text, '小女孩每次同时攻击两个敌人');

  const pair = shotsAfterWind(LEVEL3, [foe(1, 'robe', 20), foe(2, 'robe', 70)]);
  assert.equal(pair.length, 2);
  assert.deepEqual(pair.map((shot) => shot.targetId).sort(), [1, 2]);
  assert.equal(pair[0].damage, pair[1].damage);
  assert.equal(pair[0].damage, LEVEL3.hero.damage);
  assert.ok(pair.some((shot) => shot.kind === 'spark'));

  const solo = shotsAfterWind(LEVEL3, [foe(1, 'robe', 20)]);
  assert.equal(solo.length, 1);
  assert.equal(solo[0].targetId, 1);

  const earlier = shotsAfterWind(LEVEL2, [foe(1, 'runner', 20), foe(2, 'runner', 70)]);
  assert.equal(earlier.length, 1);
});

test('berserk triples attack speed and raises damage once', () => {
  const level4 = { ...LEVEL3, id: 'age16', age: 16 };
  assert.equal(levelNumber(level4), 4);
  assert.equal(levelSkills(level4).berserk, true);
  assert.equal(levelSkills(LEVEL3).berserk, false);
  assert.equal(levelSkills({ id: 'age32' }).berserk, true);
  const opened = createMatch(level4, { intro: false, quiet: true });
  assert.equal(opened.rage, 'ready');
  assert.equal(opened.unlock.name, '狂暴');
  assert.equal(opened.unlock.text, '5秒内攻速变3倍、伤害提高（每关一次）');

  function hits(rage) {
    const state = createMatch(level4, { intro: false, quiet: true });
    state.phase = 'wave';
    state.queue = [{ type: 'robe', in: 90 }];
    const at = pointAlong(level4.points, 40);
    state.hero.x = at.x;
    state.hero.y = at.y;
    state.enemies.push({ ...foe(1, 'robe', 40), hp: 8000, max: 8000 });
    if (rage) assert.equal(useRage(state), true);
    for (let i = 0; i < 100; i++) step(state, level4, 0.05);
    return { lost: 8000 - state.enemies[0].hp, rage: state.rage, again: useRage(state) };
  }
  const plain = hits(false);
  const fast = hits(true);
  assert.equal(fast.rage, 'spent');
  assert.equal(fast.again, false);
  assert.ok(fast.lost > plain.lost * 3.2, fast.lost + ' vs ' + plain.lost);
  assert.ok(fast.lost < plain.lost * 5.2, fast.lost + ' vs ' + plain.lost);

  const state = createMatch(level4, { intro: false, quiet: true });
  assert.equal(startWave(state, level4), true);
  assert.equal(useRage(state), true);
  state.enemies.push({ ...foe(4, 'robe', level4.pathLen), hp: 80, max: 80 });
  step(state, level4, 0.05);
  assert.equal(state.phase, 'lost');
  assert.equal(retryWave(state), true);
  assert.equal(state.rage, 'ready');
  state.rage = 'spent';
  assert.equal(startWave(state, level4), true);
  state.enemies.push({ ...foe(5, 'robe', level4.pathLen), hp: 80, max: 80 });
  step(state, level4, 0.05);
  assert.equal(retryWave(state), true);
  assert.equal(state.rage, 'spent');
});

test('failing a wave retries that same wave', () => {
  const state = fresh();
  state.quiet = true;
  assert.equal(placeTower(state, LEVEL1, 'a', 'cowboy'), true);
  state.hero.x = 90;
  state.hero.y = 220;
  const coins = state.coins;
  assert.equal(startWave(state, LEVEL1), true);
  leak(state, LEVEL1);
  assert.equal(state.phase, 'lost');
  state.coins = 1;
  state.towers.length = 0;
  state.wave = 3;
  assert.equal(retryWave(state), true);
  assert.equal(state.phase, 'build');
  assert.equal(state.wave, 0);
  assert.equal(state.coins, coins);
  assert.equal(state.bites, LEVEL1.cakeHp);
  assert.equal(state.towers.length, 1);
  assert.equal(state.towers[0].helperId, 'cowboy');
  assert.equal(state.towers[0].slotId, 'a');
  assert.equal(state.hero.x, 90);
  assert.equal(state.hero.y, 220);
  assert.equal(state.enemies.length, 0);
  assert.equal(startWave(state, LEVEL1), true);
  assert.equal(state.wave, 0);
  assert.ok(state.queue.every((item) => item.type === 'crabSoft'));

  const later = fresh();
  later.quiet = true;
  later.wave = 2;
  assert.equal(placeTower(later, LEVEL1, 'h', 'dino'), true);
  later.hero.x = 40;
  later.hero.y = 300;
  const laterCoins = later.coins;
  assert.equal(startWave(later, LEVEL1), true);
  leak(later, LEVEL1);
  assert.equal(later.phase, 'lost');
  later.coins = 0;
  assert.equal(retryWave(later), true);
  assert.equal(later.phase, 'build');
  assert.equal(later.wave, 2);
  assert.equal(later.coins, laterCoins);
  assert.equal(later.towers[0].helperId, 'dino');
  assert.equal(later.hero.x, 40);
  assert.equal(startWave(later, LEVEL1), true);
  assert.equal(later.wave, 2);
  assert.ok(later.queue.some((item) => item.type === 'soldierSoft'));
});

test('level 4 is the high school', () => {
  assert.equal(getLevel('age16'), LEVEL4);
  assert.equal(LEVEL4.place, '高中校园');
  assert.equal(LEVEL4.age, 16);
  assert.equal(levelNumber(LEVEL4), 4);
  assert.equal(LEVEL4.helpers.length, 4);
  assert.deepEqual(LEVEL4.helpers.map((help) => help.id), ['pal', 'bestie', 'mom', 'dad']);
  assert.equal(LEVEL4.helpers.find((help) => help.id === 'bestie').reveal, true);
  assert.equal(LEVEL4.helpers.find((help) => help.id === 'bestie').blurb, '拉着路过的人聊天，让他们走慢，还能套出伪装');
  assert.equal(LEVEL4.waves.length, 4);
  assert.equal(LEVEL4.waves[3].boss, true);
  assert.equal(countTurns(WAYPOINTS4), 11);
  assert.equal(LEVEL4.enemies.exam.name, '高考大魔王');
  assert.equal(LEVEL4.enemies.exam.summon, 'cut');
  assert.equal(LEVEL4.enemies.exam.summonCap, 2);
  assert.deepEqual(Object.fromEntries(Object.entries(LEVEL4.enemies).map(([id, enemy]) => [id, enemy.hp])), {
    thief: 132, thiefSoft: 110, bully: 572, cut: 95, cutSoft: 123, exam: 5280,
  });
  assert.equal(LEVEL4.enemies.cut.speed, 100);
  assert.equal(LEVEL4.enemies.cutSoft.speed, 136);
  assert.equal(LEVEL4.hero.damage, 13);
  assert.equal(GROW.age16.from, 'sprites/td/girl8.png');
  assert.equal(GROW.age16.to, 'sprites/td/girl16.png');
  assert.equal(GROW.age16.fromAge, '八岁');
  assert.equal(GROW.age16.toAge, '十六岁');
  const state = createMatch(LEVEL4, { intro: false, quiet: true });
  assert.equal(state.skill, 'ready');
  assert.equal(state.rage, 'ready');
  assert.equal(levelSkills(LEVEL4).group, true);
  assert.equal(levelSkills(LEVEL4).berserk, true);
  assert.equal(state.unlock.name, '狂暴');
  assert.equal(state.unlock.text, '5秒内攻速变3倍、伤害提高（每关一次）');
  for (const name of ['map4', 'girl16', 'pal', 'bestie', 'mom', 'dad', 'bully', 'student', 'thief', 'cut', 'exam']) {
    assert.equal(fs.existsSync(path.join(root, 'sprites/td', name + '.png')), true, name);
  }
});

test('the top student reveals a disguised thief', () => {
  const state = createMatch(LEVEL4, { intro: false, quiet: true });
  const at = pointAlong(LEVEL4.points, 80);
  state.phase = 'wave';
  state.queue = [{ type: 'thief', in: 80 }];
  state.hero.x = 20;
  state.hero.y = 20;
  state.hero.cool = 0;
  state.hero.wind = 0.05;
  state.enemies.push({
    id: 1, type: 'thiefSoft', dist: 80, hp: 118, max: 118, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 0, boss: false, cloak: true, revealed: false, look: 'student', realLook: 'thief',
  });
  step(state, LEVEL4, 0.05);
  assert.equal(state.enemies[0].revealed, false);
  assert.equal(state.shots.length, 0);
  assert.equal(state.enemies[0].hp, 118);
  const reach = LEVEL4.helpers.find((help) => help.id === 'bestie').range;
  const slot = LEVEL4.slots.find((item) => Math.hypot(item.x - at.x, item.y - at.y) <= reach);
  assert.ok(slot, 'a slot near the thief');
  state.coins = 200;
  assert.equal(placeTower(state, LEVEL4, slot.id, 'bestie'), true);
  step(state, LEVEL4, 0.05);
  assert.equal(state.enemies[0].revealed, true);
  assert.equal(state.enemies[0].look, 'thief');
});

test('only the girl and her best friend can unveil a disguise', () => {
  const state = createMatch(LEVEL4, { intro: false, quiet: false });
  const at = pointAlong(LEVEL4.points, 40);
  state.phase = 'wave';
  state.queue = [{ type: 'thief', in: 80 }];
  state.hero.x = LEVEL4.heroStart.x;
  state.hero.y = LEVEL4.heroStart.y;
  state.hero.path = null;
  state.enemies.push({
    id: 1, type: 'thief', dist: 40, hp: 132, max: 132, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 0, boss: false, cloak: true, revealed: false, look: 'mom', realLook: 'thief',
  });
  assert.ok(Math.hypot(state.hero.x - at.x, state.hero.y - at.y) > 36);
  const reach = LEVEL4.helpers.find((help) => help.id === 'mom').range;
  const slot = LEVEL4.slots.find((item) => Math.hypot(item.x - at.x, item.y - at.y) <= reach - 8);
  assert.ok(slot);
  state.coins = 200;
  assert.equal(placeTower(state, LEVEL4, slot.id, 'mom'), true);
  state.towers[0].cool = 0;
  step(state, LEVEL4, 0.05);
  assert.equal(state.enemies[0].revealed, false);
  assert.equal(state.shots.length, 0);
  assert.equal(state.enemies[0].look, 'mom');
  moveHero(state, LEVEL4, at.x, at.y);
  for (let i = 0; i < 80 && Math.hypot(state.hero.x - at.x, state.hero.y - at.y) > 30; i++) step(state, LEVEL4, 0.05);
  assert.equal(state.enemies[0].revealed, true);
  assert.equal(state.enemies[0].look, 'thief');
  const puff = state.fx.find((fx) => fx.kind === 'unveil');
  assert.ok(puff);
  assert.equal(puff.max, 0.95);
  assert.ok(puff.stars.length >= 5);
  assert.equal(puff.short, false);
});

test('a reduced-motion unveil stays small and short', () => {
  const state = createMatch(LEVEL4, { intro: false, quiet: false });
  state.reduceMotion = true;
  const at = pointAlong(LEVEL4.points, 40);
  state.phase = 'wave';
  state.queue = [{ type: 'thief', in: 80 }];
  state.hero.x = at.x;
  state.hero.y = at.y;
  state.enemies.push({
    id: 1, type: 'thief', dist: 40, hp: 132, max: 132, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 0, boss: false, cloak: true, revealed: false, look: 'mom', realLook: 'thief',
  });
  step(state, LEVEL4, 0.05);
  const puff = state.fx.find((fx) => fx.kind === 'unveil');
  assert.ok(puff);
  assert.ok(puff.life <= 0.45);
  assert.ok(puff.stars.length <= 4);
  assert.equal(puff.short, true);
});

test('a disguised thief wears a helper face and the hint explains it', () => {
  const faces = new Set(LEVEL4.helpers.map((help) => help.id));
  const state = createMatch(LEVEL4, { intro: false, quiet: true });
  assert.equal(startWave(state, LEVEL4), true);
  let spawned = null;
  for (let i = 0; i < 40 && !spawned; i++) {
    step(state, LEVEL4, 0.05);
    spawned = state.enemies.find((enemy) => enemy.cloak);
  }
  assert.ok(spawned);
  assert.equal(spawned.revealed, false);
  assert.ok(faces.has(spawned.look), spawned.look);
  assert.equal(state.cloakHint.text, '有人伪装成伙伴混进来了！带小女孩走过去让他们现形');
  assert.equal(state.enemyTip, null);
});

test('helpers on every level attack without the hero moving', () => {
  const cases = [
    [LEVEL1, 'soldier', 'cowboy'],
    [LEVEL5, 'ticket', 'hubby'],
  ];
  for (const [level, type, helperId] of cases) {
    const state = createMatch(level, { intro: false, quiet: true });
    const at = pointAlong(level.points, 80);
    state.phase = 'wave';
    state.queue = [];
    state.hero.x = 4;
    state.hero.y = 4;
    state.hero.path = null;
    const def = level.enemies[type];
    state.enemies.push({
      id: 1, type, dist: 80, hp: def.hp, max: def.hp, flash: 0, stun: 0, rope: 0, slow: 1,
      skill: 99, boss: false, cloak: false, revealed: false, meet: 99, burst: 0, blameCd: 99,
    });
    const help = level.helpers.find((item) => item.id === helperId);
    const slot = level.slots.find((item) => Math.hypot(item.x - at.x, item.y - at.y) <= help.range - 4);
    assert.ok(slot, level.id);
    state.coins = 400;
    assert.equal(placeTower(state, level, slot.id, helperId), true);
    state.towers[0].cool = 0;
    const before = state.enemies[0].hp;
    step(state, level, 0.05);
    assert.equal(state.hero.x, 4, level.id);
    assert.ok(state.shots.length > 0 || state.enemies[0].hp < before, level.id);
  }
});

test('clearing a level tosses a short celebration', () => {
  function finish(level) {
    const state = createMatch(level, { intro: false, quiet: false });
    state.phase = 'wave';
    state.wave = level.waves.length - 1;
    state.queue = [];
    state.enemies = [];
    step(state, level, 0.05);
    return state;
  }
  const mid = finish(LEVEL1);
  assert.equal(mid.phase, 'won');
  assert.equal(mid.fx.filter((fx) => fx.kind === 'party').length, 18);
  const last = finish(LEVEL5);
  assert.equal(last.fx.filter((fx) => fx.kind === 'party').length, 40);
  assert.ok(last.fx.some((fx) => fx.shape === 'flame'));
  const quiet = createMatch(LEVEL4, { intro: false, quiet: false });
  quiet.reduceMotion = true;
  quiet.phase = 'wave';
  quiet.wave = LEVEL4.waves.length - 1;
  quiet.queue = [];
  quiet.enemies = [];
  step(quiet, LEVEL4, 0.05);
  const bits = quiet.fx.filter((fx) => fx.kind === 'party');
  assert.equal(bits.length, 8);
  assert.ok(bits.every((fx) => fx.life <= 0.5));
});

test('a friend speeds nearby helpers and not himself', () => {
  const state = createMatch(LEVEL4, { intro: false, quiet: true });
  state.coins = 400;
  const pal = LEVEL4.helpers.find((help) => help.id === 'pal');
  let home = null;
  let near = null;
  for (const slot of LEVEL4.slots) {
    const other = LEVEL4.slots.find((item) => item !== slot && Math.hypot(item.x - slot.x, item.y - slot.y) <= pal.range);
    if (other) {
      home = slot;
      near = other;
      break;
    }
  }
  assert.ok(home && near);
  assert.equal(placeTower(state, LEVEL4, home.id, 'pal'), true);
  assert.equal(placeTower(state, LEVEL4, near.id, 'mom'), true);
  assert.equal(towerHaste(state, LEVEL4, near), 1.25);
  assert.equal(towerHaste(state, LEVEL4, home), 1);
  state.towers[0].rank = 1;
  assert.equal(towerHaste(state, LEVEL4, near), 1.4);
});

test('a plain handful of helpers clears level 4', () => {
  const plan = [['c', 'bestie'], ['k', 'pal'], ['l', 'dad'], ['p', 'mom']];
  const state = createMatch(LEVEL4, { intro: false, quiet: true });
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 22000) {
    if (state.phase === 'build') startWave(state, LEVEL4);
    const next = plan[state.towers.length];
    const help = next && LEVEL4.helpers.find((item) => item.id === next[1]);
    if (help && state.coins >= help.cost) placeTower(state, LEVEL4, next[0], next[1]);
    else if (!next) for (const tower of state.towers) upgradeTower(state, LEVEL4, tower.slotId);
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead) {
      const at = pointAlong(LEVEL4.points, Math.max(0, lead.dist - 16));
      moveHero(state, LEVEL4, at.x, at.y + 6);
    }
    if (state.enemies.some((enemy) => enemy.boss)) useRage(state);
    if (lead && lead.dist > LEVEL4.pathLen - 140) useSkill(state);
    step(state, LEVEL4, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'won', 'wave ' + state.wave);
  assert.equal(state.towers.length, 4, 'towers ' + state.towers.length);
});

test('the exam boss summons at most two line-cutters', () => {
  const aura = LEVEL4.enemies.exam.aura;
  LEVEL4.enemies.exam.aura = 0;
  try {
    const state = createMatch(LEVEL4, { intro: false, quiet: true });
    state.phase = 'wave';
    state.queue = [{ type: 'exam', in: 99 }];
    state.enemies.push({
      id: 1, type: 'exam', dist: 80, hp: 5200, max: 5200, flash: 0, stun: 0, rope: 0, slow: 1,
      skill: 0.01, boss: true, summons: 0, holdImmune: 0, ice: 0,
    });
    for (let i = 0; i < 900; i++) {
      step(state, LEVEL4, 0.05);
      for (const enemy of state.enemies) {
        if (enemy.boss) enemy.dist = 80;
        else enemy.dist = 40;
      }
    }
    const boss = state.enemies.find((enemy) => enemy.boss);
    assert.ok(boss);
    assert.equal(boss.summons, 2);
    assert.equal(state.enemies.filter((enemy) => enemy.type === 'cut').length, 2);
  } finally {
    LEVEL4.enemies.exam.aura = aura;
  }
});

test('level 5 is the bay and ends the campaign', () => {
  assert.equal(getLevel('age32'), LEVEL5);
  assert.equal(LEVEL5.place, '硅谷');
  assert.equal(LEVEL5.age, 32);
  assert.equal(levelNumber(LEVEL5), 5);
  assert.equal(LEVEL5.hero.damage, 15);
  assert.equal(LEVEL5.heroSprite, 'girl32');
  assert.equal(LEVEL5.helpers.length, 5);
  assert.deepEqual(LEVEL5.helpers.map((help) => help.id), ['hubby', 'doodle', 'coffee', 'gate', 'lunch']);
  assert.equal(LEVEL5.helpers.find((help) => help.id === 'hubby').blurb, '陪你打怪');
  assert.equal(LEVEL5.waves.length, 4);
  assert.equal(LEVEL5.waves[3].boss, true);
  assert.equal(countTurns(WAYPOINTS5), 49);
  assert.deepEqual(Object.fromEntries(Object.entries(LEVEL5.enemies).map(([id, enemy]) => [id, enemy.hp])), {
    blame: 286, meet: 748, ticket: 62, ticketSoft: 77, jam: 396, deadline: 5830,
  });
  assert.equal(LEVEL5.enemies.deadline.name, 'Deadline 大魔王');
  assert.equal(LEVEL5.enemies.deadline.summon, 'ticket');
  assert.equal(LEVEL5.enemies.deadline.summonCap, 2);
  assert.equal(GROW.age32.from, 'sprites/td/girl16.png');
  assert.equal(GROW.age32.to, 'sprites/td/girl32.png');
  assert.equal(GROW.age32.fromAge, '十六岁');
  assert.equal(GROW.age32.toAge, '三十二岁');
  const ending = campaignEnding(LEVEL5);
  assert.equal(ending.title, '32岁生日快乐');
  assert.equal(ending.wish, 'Happy birthday, Elva.');
  assert.equal(ending.candles, 5);
  assert.equal(campaignEnding(LEVEL4), null);
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  assert.equal(state.skill, 'ready');
  assert.equal(state.rage, 'ready');
  assert.equal(levelSkills(LEVEL5).group, true);
  assert.equal(levelSkills(LEVEL5).berserk, true);
  assert.equal(state.unlock, null);
  for (const name of ['map5', 'girl32', 'hubby', 'doodle', 'coffee', 'gate', 'lunch', 'blame', 'meet', 'ticket', 'jam', 'deadline']) {
    assert.equal(fs.existsSync(path.join(root, 'sprites/td', name + '.png')), true, name);
  }
  for (const wave of LEVEL5.waves) {
    for (const group of wave.groups) {
      const enemy = LEVEL5.enemies[group.type];
      assert.ok(enemy.look || group.type);
      assert.equal(fs.existsSync(path.join(root, 'sprites/td', (enemy.look || group.type) + '.png')), true, group.type);
    }
  }
});

test('a blamed coworker passes half the hit to a neighbor', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  const blamed = {
    id: 1, type: 'blame', dist: 80, hp: 260, max: 260, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 0, boss: false, burst: 0, blameCd: 0,
  };
  const neighbor = {
    id: 2, type: 'ticket', dist: 100, hp: 62, max: 62, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 0, boss: false, burst: 0, blameCd: 0,
  };
  state.enemies.push(blamed, neighbor);
  hurt(state, LEVEL5, blamed, 20, 0);
  assert.equal(blamed.hp, 248);
  assert.equal(neighbor.hp, 62 - 6);
  assert.equal(blamed.burst || 0, 0);
});

test('a blamed coworker shrugs off part of a hit and sprints', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  const enemy = {
    id: 1, type: 'blame', dist: 40, hp: 260, max: 260, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 0, boss: false, burst: 0, blameCd: 0,
  };
  hurt(state, LEVEL5, enemy, 20, 0);
  assert.equal(enemy.hp, 248);
  assert.ok(enemy.burst > 0);
  hurt(state, LEVEL5, enemy, 20, 0);
  assert.equal(enemy.hp, 228);
});

test('a meeting manager silences one helper at a time', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  state.phase = 'wave';
  state.queue = [{ type: 'meet', in: 99 }];
  state.coins = 400;
  const at = pointAlong(LEVEL5.points, 180);
  const near = LEVEL5.slots
    .map((slot) => ({ slot, d: Math.hypot(slot.x - at.x, slot.y - at.y) }))
    .filter((item) => item.d <= LEVEL5.enemies.meet.meetRange)
    .sort((a, b) => a.d - b.d);
  assert.ok(near.length >= 2);
  assert.equal(placeTower(state, LEVEL5, near[0].slot.id, 'hubby'), true);
  assert.equal(placeTower(state, LEVEL5, near[1].slot.id, 'coffee'), true);
  state.hero.cool = 9;
  state.hero.wind = 0;
  state.enemies.push({
    id: 1, type: 'meet', dist: 180, hp: 680, max: 680, flash: 0, stun: 0, rope: 0, slow: 1,
    skill: 9, boss: false, meet: 0.01, ice: 0,
  });
  step(state, LEVEL5, 0.05);
  state.enemies[0].dist = 180;
  const muted = state.towers.filter((tower) => (tower.mute || 0) > 0);
  assert.equal(muted.length, 1);
  assert.equal(muted[0].slotId, near[0].slot.id);
  state.towers.forEach((tower) => { tower.cool = 0; });
  step(state, LEVEL5, 0.05);
  state.enemies[0].dist = 180;
  assert.ok(state.towers[0].cool <= 0);
  state.towers[0].mute = 0;
  state.towers[0].cool = 0;
  step(state, LEVEL5, 0.05);
  assert.ok(state.towers[0].cool > 0.4);
});

test('a plain handful of helpers clears level 5', () => {
  const plan = [['c', 'doodle'], ['g', 'hubby'], ['l', 'coffee'], ['q', 'gate'], ['x', 'lunch']];
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  let guard = 0;
  while (state.phase !== 'won' && state.phase !== 'lost' && guard < 24000) {
    if (state.phase === 'build') startWave(state, LEVEL5);
    const next = plan[state.towers.length];
    const help = next && LEVEL5.helpers.find((item) => item.id === next[1]);
    if (help && state.coins >= help.cost) placeTower(state, LEVEL5, next[0], next[1]);
    else if (!next) for (const tower of state.towers) upgradeTower(state, LEVEL5, tower.slotId);
    let lead = null;
    for (const enemy of state.enemies) if (!lead || enemy.dist > lead.dist) lead = enemy;
    if (lead) {
      const at = pointAlong(LEVEL5.points, Math.max(0, lead.dist - 16));
      moveHero(state, LEVEL5, at.x, at.y + 6);
    }
    if (state.enemies.some((enemy) => enemy.boss)) useRage(state);
    if (lead && lead.dist > LEVEL5.pathLen - 140) useSkill(state);
    step(state, LEVEL5, 0.05);
    guard += 1;
  }
  assert.equal(state.phase, 'won', 'wave ' + state.wave);
  assert.equal(state.towers.length, 5, 'towers ' + state.towers.length);
});

test('a traffic jam slows the enemies stacked behind it', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  state.phase = 'wave';
  state.queue = [{ type: 'jam', in: 99 }];
  state.enemies.push(
    {
      id: 1, type: 'jam', dist: 120, hp: 396, max: 396, flash: 0, stun: 0, rope: 0, slow: 1,
      rush: 1, skill: 9, boss: false, nip: 0,
    },
    {
      id: 2, type: 'ticket', dist: 80, hp: 62, max: 62, flash: 0, stun: 0, rope: 0, slow: 1,
      rush: 1, skill: 9, boss: false, nip: 0,
    },
  );
  step(state, LEVEL5, 0.05);
  const follower = state.enemies.find((enemy) => enemy.type === 'ticket');
  assert.ok(follower.slow <= LEVEL5.enemies.jam.trafficSlow);
});

test('the doodle bite leaves the enemy slow', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  state.phase = 'wave';
  state.coins = 200;
  const help = LEVEL5.helpers.find((item) => item.id === 'doodle');
  const slot = LEVEL5.slots.find((item) => {
    const along = pointAlong(LEVEL5.points, 200);
    return Math.hypot(item.x - along.x, item.y - along.y) < help.range - 8;
  });
  assert.ok(slot);
  assert.equal(placeTower(state, LEVEL5, slot.id, 'doodle'), true);
  state.towers[0].cool = 0;
  state.enemies.push({
    id: 1, type: 'ticket', dist: 200, hp: 80, max: 80, flash: 0, stun: 0, rope: 0, slow: 1,
    rush: 1, skill: 9, boss: false, nip: 0,
  });
  for (let i = 0; i < 40; i++) {
    state.enemies[0].dist = 200;
    step(state, LEVEL5, 0.05);
    if ((state.enemies[0].nip || 0) > 0) break;
  }
  assert.ok(state.enemies[0].nip > 0);
  assert.ok(state.enemies[0].nipSlow < 1);
});

test('the bike commuter sweeps enemies on the highway', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  state.phase = 'wave';
  state.coins = 200;
  const help = LEVEL5.helpers.find((item) => item.id === 'lunch');
  const slot = LEVEL5.slots.find((item) => {
    const along = pointAlong(LEVEL5.points, 240);
    return Math.hypot(item.x - along.x, item.y - along.y) < help.range;
  });
  assert.ok(slot);
  assert.equal(placeTower(state, LEVEL5, slot.id, 'lunch'), true);
  state.towers[0].cool = 0;
  state.enemies.push({
    id: 1, type: 'ticket', dist: 240, hp: 80, max: 80, flash: 0, stun: 0, rope: 0, slow: 1,
    rush: 1, skill: 9, boss: false, nip: 0,
  });
  const before = state.enemies[0].hp;
  step(state, LEVEL5, 0.05);
  assert.ok(state.enemies[0].hp < before);
  assert.ok(state.towers[0].pose > 0);
});

test('the deadline boss enters a sprint phase when hurt', () => {
  const state = createMatch(LEVEL5, { intro: false, quiet: true });
  state.phase = 'wave';
  state.queue = [{ type: 'deadline', in: 99 }];
  state.enemies.push(
    {
      id: 1, type: 'deadline', dist: 80, hp: 1500, max: 5830, flash: 0, stun: 0, rope: 0, slow: 1,
      rush: 1, skill: 9, boss: true, summons: 0, holdImmune: 0, phase: 1, nip: 0,
    },
    {
      id: 2, type: 'ticket', dist: 100, hp: 62, max: 62, flash: 0, stun: 0, rope: 0, slow: 1,
      rush: 1, skill: 9, boss: false, nip: 0,
    },
  );
  step(state, LEVEL5, 0.05);
  const boss = state.enemies.find((enemy) => enemy.boss);
  const ticket = state.enemies.find((enemy) => enemy.type === 'ticket');
  assert.equal(boss.phase, 3);
  assert.ok(ticket.rush > 1);
});

test('the deadline boss summons at most two tickets', () => {
  const aura = LEVEL5.enemies.deadline.aura;
  LEVEL5.enemies.deadline.aura = 0;
  try {
    const state = createMatch(LEVEL5, { intro: false, quiet: true });
    state.phase = 'wave';
    state.queue = [{ type: 'deadline', in: 99 }];
    state.enemies.push({
      id: 1, type: 'deadline', dist: 80, hp: 5600, max: 5600, flash: 0, stun: 0, rope: 0, slow: 1,
      skill: 0.01, boss: true, summons: 0, holdImmune: 0, ice: 0,
    });
    for (let i = 0; i < 900; i++) {
      step(state, LEVEL5, 0.05);
      for (const enemy of state.enemies) {
        if (enemy.boss) enemy.dist = 80;
        else enemy.dist = 40;
      }
    }
    const boss = state.enemies.find((enemy) => enemy.boss);
    assert.ok(boss);
    assert.equal(boss.summons, 2);
    assert.equal(state.enemies.filter((enemy) => enemy.type === 'ticket').length, 2);
  } finally {
    LEVEL5.enemies.deadline.aura = aura;
  }
});

function pngSize(rel) {
  const buf = fs.readFileSync(path.join(root, rel));
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

test('characters keep detailed sources and grow on screen', () => {
  const render = fs.readFileSync(path.join(root, 'js/td/render.js'), 'utf8');
  const hero = render.match(/const HERO_H = \{([^}]+)\}/);
  assert.ok(hero, 'hero draw heights');
  const heights = [...hero[1].matchAll(/(\w+):\s*(\d+)/g)].map((item) => [item[1], Number(item[2])]);
  const byName = Object.fromEntries(heights);
  assert.deepEqual(heights.map((item) => item[1]), [30, 36, 40, 44, 48]);
  assert.ok(byName.toddler < byName.girl4 && byName.girl4 < byName.girl8 && byName.girl8 < byName.girl16 && byName.girl16 < byName.girl32);
  for (const name of ['toddler-idle.png', 'girl4.png', 'girl8.png', 'girl16.png', 'girl32.png', 'hubby.png', 'dad.png', 'mom.png']) {
    const size = pngSize('sprites/td/' + name);
    assert.ok(size.h >= 120, name + ' stays high resolution, got ' + size.h);
  }
  assert.match(render, /imageSmoothingEnabled = true/);
  const main = fs.readFileSync(path.join(root, 'js/td/main.js'), 'utf8');
  assert.match(main, /Math\.min\(3, window\.devicePixelRatio/);
  const bear = pngSize('sprites/td/bear.png');
  const crab = pngSize('sprites/td/crab.png');
  assert.ok(bear.h > crab.h);
});

test('placing, upgrading, and skills emit their sounds', () => {
  const state = fresh();
  state.events.length = 0;
  assert.equal(placeTower(state, LEVEL1, LEVEL1.slots[0].id, 'cowboy'), true);
  assert.ok(state.events.some((event) => event.type === 'place'));
  state.coins = 200;
  assert.equal(upgradeTower(state, LEVEL1, LEVEL1.slots[0].id), true);
  assert.ok(state.events.some((event) => event.type === 'upgrade'));
  state.phase = 'wave';
  state.skill = 'ready';
  state.rage = 'ready';
  assert.equal(useSkill(state), true);
  assert.equal(useRage(state), true);
  assert.ok(state.events.some((event) => event.type === 'freeze'));
  assert.ok(state.events.some((event) => event.type === 'rage'));
});

test('five quick taps open the level jump, and the save is not the lit count', () => {
  let taps = [];
  for (let i = 0; i < 4; i++) {
    const noted = noteSecretTap(taps, 1000 + i * 300);
    taps = noted.taps;
    assert.equal(noted.open, false);
  }
  const opened = noteSecretTap(taps, 1000 + 4 * 300);
  assert.equal(opened.open, true);
  assert.deepEqual(opened.taps, []);
  const late = noteSecretTap([0], 2500);
  assert.equal(late.open, false);
  assert.equal(late.taps.length, 1);

  assert.equal(levelFromQuery('4').id, 'age16');
  assert.equal(levelFromQuery('5').id, 'age32');
  assert.equal(levelFromQuery('1').id, 'age2');
  assert.equal(levelFromQuery('0'), null);
  assert.equal(levelFromQuery('6'), null);
  assert.equal(levelFromQuery('age16'), null);

  assert.equal(jumpLitCount('age2'), 0);
  assert.equal(jumpLitCount('age16'), 3);
  assert.equal(jumpLitCount('age32'), 4);
  const level4 = getLevel('age16');
  const level5 = getLevel('age32');
  assert.equal(level4.helpers.length, 4);
  assert.equal(level5.helpers.length, 5);
  assert.equal(levelSkills(level4).freeze, true);
  assert.equal(levelSkills(level4).group, true);
  assert.equal(levelSkills(level4).berserk, true);
  assert.equal(levelSkills(getLevel('age4')).freeze, true);
  assert.equal(levelSkills(getLevel('age4')).berserk, false);
  assert.equal(levelSkills(getLevel('age8')).group, true);
  const visited = createMatch(level5, { intro: false, quiet: true, lit: jumpLitCount('age32') });
  assert.equal(visited.lit, 4);
  assert.equal(visited.wave, 0);
  assert.equal(visited.coins, level5.coins);
  const storage = { saved: null, setItem(key, value) { this.saved = value; }, getItem() { return this.saved; } };
  const kept = blankProgress();
  saveProgress(storage, kept);
  assert.deepEqual(JSON.parse(storage.saved).candles, []);
});

test('level 5 uses the same playfield insets as level 4', () => {
  const shared = { top: 70, bottom: 150 };
  assert.deepEqual(playfieldInsets('age32', shared.top, shared.bottom, false), playfieldInsets('age16', shared.top, shared.bottom, false));
  assert.deepEqual(playfieldInsets('age32', shared.top, shared.bottom, true), { top: 0, bottom: 0 });
  assert.equal(LEVEL5.mapW, LEVEL4.mapW);
  assert.equal(LEVEL5.mapH, LEVEL4.mapH);
});

test('service worker caches the tower defense', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const ui = fs.readFileSync(path.join(root, 'js/td/ui.js'), 'utf8');
  assert.match(sw, /xingzhu-wythbd-v74/);
  assert.match(sw, /\/wythbd/);
  assert.doesNotMatch(sw, /\/escape/);
  assert.match(sw, /audio\/level1-childhood\.mp3/);
  assert.doesNotMatch(sw, /youtube\.com/);
  assert.equal(fs.existsSync(path.join(root, 'audio/level1-childhood.mp3')), true);
  assert.match(ui, /enemy\.look \|\| type/);
  assert.match(ui, /enemy\.look \|\| info\.id/);
  assert.doesNotMatch(ui, /sprites\/td\/' \+ type \+ '\.png'/);
  const render = fs.readFileSync(path.join(root, 'js/td/render.js'), 'utf8');
  assert.doesNotMatch(render, /slow < 0\.95[\s\S]{0,120}height \* 0\.7/);
  assert.match(sw, /toddler-idle\.png/);
  assert.doesNotMatch(sw, /toddler-walk\.png/);
  assert.match(ui, /蛋糕被吃光啦/);
  assert.match(ui, /通关！/);
  const css = fs.readFileSync(path.join(root, 'css/game.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion/);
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
    'js/td/level3.js',
    'sprites/td/map3.png',
    'sprites/td/girl8.png',
    'sprites/td/arch.png',
    'js/td/level4.js',
    'sprites/td/map4.png',
    'sprites/td/girl16.png',
    'sprites/td/bestie.png',
    'sprites/td/exam.png',
    'js/td/level5.js',
    'js/td/bgm.js',
    'audio/level1-childhood.mp3',
    'sprites/td/map5.png',
    'sprites/td/landmark-google.png',
    'sprites/td/landmark-meta.png',
    'sprites/td/landmark-vmware.png',
    'sprites/td/landmark-asana.png',
    'sprites/td/girl32.png',
    'sprites/td/doodle.png',
    'sprites/td/deadline.png',
    'css/game.css',
  ]) {
    assert.match(sw, new RegExp(file.replace('.', '\\.')));
    assert.equal(fs.existsSync(path.join(root, file)), true, file);
  }
});

function memoryStorage(seed = {}) {
  const data = { ...seed };
  return {
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
    },
    setItem(key, value) {
      data[key] = String(value);
    },
  };
}

function bgmHarness(storage = memoryStorage()) {
  const audio = {
    log: [],
    play(src) { this.log.push(['audio', src]); },
    pause() { this.log.push(['audio-pause']); },
    stop() { this.log.push(['audio-stop']); },
  };
  const youtube = {
    log: [],
    play(id) { this.log.push(['yt', id]); },
    pause() { this.log.push(['yt-pause']); },
    stop() { this.log.push(['yt-stop']); },
  };
  const bgm = createBgm({ audio, youtube, storage });
  return { bgm, audio, youtube, storage };
}

test('every level has a spawn gate on the path and off the pads', () => {
  const themes = ['toy', 'play', 'portal', 'school', 'tunnel'];
  for (const level of [LEVEL1, LEVEL2, LEVEL3, LEVEL4, LEVEL5]) {
    const gate = spawnGate(level);
    assert.ok(gate, level.id);
    assert.equal(themes.includes(gate.theme), true, level.id);
    const a = level.points[0];
    const b = level.points[1];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const turn = Math.atan2(Math.sin(gate.angle - angle), Math.cos(gate.angle - angle));
    assert.ok(Math.abs(turn) < 0.001, level.id);
    assert.ok(Math.hypot(gate.x - a.x, gate.y - a.y) < 30, level.id);
    const box = spawnBounds(gate);
    assert.ok(box.right - box.left >= 16 && box.bottom - box.top >= 12, level.id);
    assert.ok(box.left >= 0 && box.top >= 0 && box.right <= level.mapW && box.bottom <= level.mapH, level.id);
    for (const slot of level.slots) {
      assert.equal(hitsSlot(gate, slot, level.tile), false, level.id + ' ' + slot.id);
    }
  }
  assert.equal(new Set([LEVEL1, LEVEL2, LEVEL3, LEVEL4, LEVEL5].map((level) => spawnGate(level).theme)).size, 5);
});

test('the top bar has one button for effects and music', () => {
  const ui = fs.readFileSync(path.join(root, 'js/td/ui.js'), 'utf8');
  const main = fs.readFileSync(path.join(root, 'js/td/main.js'), 'utf8');
  const hud = ui.slice(ui.indexOf('function hud'), ui.indexOf('function banner'));
  assert.match(hud, /soundButton\(model, 'icon-btn'\)/);
  assert.match(hud, /trackPill\(model\)/);
  assert.doesNotMatch(hud, /data-act="bgm"/);
  assert.doesNotMatch(ui, /music-btn/);
  assert.match(ui, /const label = on \? '静音' : '已静音'/);
  assert.match(ui, /if \(!model\.sound \|\| !model\.trackLabel\) return ''/);
  assert.equal(LEVEL_BGM[1].short, '♪ 童年情景');
  assert.equal(LEVEL_BGM[2].short, '♪ 哆啦A梦');
  assert.equal(LEVEL_BGM[3].short, '♪ 霍格沃茨');
  assert.equal(LEVEL_BGM[4].short, '♪ New Boy');
  assert.equal(LEVEL_BGM[5].short, '♪ GTA 6');
  assert.match(main, /setSound\(!audio\.enabled\)/);
  assert.match(main, /bgm\.setMuted\(!on\)/);
});

test('every level has its soundtrack', () => {
  assert.equal(LEVEL_BGM[1].type, 'audio');
  assert.equal(LEVEL_BGM[1].src, './audio/level1-childhood.mp3');
  assert.equal(LEVEL_BGM[1].title, 'Scenes from Childhood (Music Box)');
  assert.equal(LEVEL_BGM[1].credit, 'Gregor Quendel (CC-BY 4.0)');
  assert.equal(LEVEL_BGM[1].short, '♪ 童年情景');
  assert.deepEqual(
    [2, 3, 4, 5].map((n) => [LEVEL_BGM[n].videoId, LEVEL_BGM[n].fallbackVideoId, LEVEL_BGM[n].short]),
    [
      ['zxgYFKERwl0', 'frSrRzEJoE4', '♪ 哆啦A梦'],
      ['pMHCp0sg7gg', 'RNsyie-_vtw', '♪ 霍格沃茨'],
      ['qRwuzHcR-wE', 'pi3XR70ysko', '♪ New Boy'],
      ['1CC4ucdhM5c', 'ovokkZZzkaw', '♪ GTA 6'],
    ],
  );
});

test('level 1 plays the local file only after a gesture, and leaving it stops the players', () => {
  const { bgm, audio, youtube } = bgmHarness();
  bgm.setLevel(1);
  assert.equal(audio.log.some((call) => call[0] === 'audio'), false);
  bgm.unlock();
  assert.deepEqual(audio.log.filter((call) => call[0] === 'audio').at(-1), ['audio', LEVEL_BGM[1].src]);
  assert.equal(youtube.log.some((call) => call[0] === 'yt'), false);
  bgm.setLevel(0);
  assert.equal(bgm.track, null);
  assert.equal(audio.log.at(-1)[0], 'audio-stop');
  assert.equal(youtube.log.at(-1)[0], 'yt-stop');
  assert.equal(audio.log.filter((call) => call[0] === 'audio').length, 1);
});

test('level 4 plays New Boy and falls back once when the player errors', () => {
  const { bgm, audio, youtube } = bgmHarness();
  bgm.unlock();
  bgm.setLevel(4);
  assert.deepEqual(youtube.log.filter((call) => call[0] === 'yt').at(-1), ['yt', 'qRwuzHcR-wE']);
  assert.equal(audio.log.some((call) => call[0] === 'audio'), false);
  bgm.onYouTubeError();
  assert.equal(bgm.videoId, 'pi3XR70ysko');
  bgm.onYouTubeError();
  assert.deepEqual(
    youtube.log.filter((call) => call[0] === 'yt').map((call) => call[1]),
    ['qRwuzHcR-wE', 'pi3XR70ysko'],
  );
  assert.equal(youtube.log.at(-1)[0], 'yt-stop');
  bgm.onEnded();
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').length, 2);
});

test('switching youtube levels plays the new song and loops that one', () => {
  const { bgm, youtube } = bgmHarness();
  bgm.unlock();
  for (const level of [2, 3, 4, 5]) bgm.setLevel(level);
  assert.deepEqual(
    youtube.log.filter((call) => call[0] === 'yt').map((call) => call[1]),
    [2, 3, 4, 5].map((level) => LEVEL_BGM[level].videoId),
  );
  bgm.onYouTubeError();
  assert.equal(bgm.videoId, LEVEL_BGM[5].fallbackVideoId);
  bgm.onEnded();
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').at(-1)[1], LEVEL_BGM[5].fallbackVideoId);
  bgm.setLevel(2);
  assert.equal(bgm.videoId, LEVEL_BGM[2].videoId);
  bgm.onYouTubeError();
  assert.equal(bgm.videoId, LEVEL_BGM[2].fallbackVideoId);
  bgm.onEnded();
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').at(-1)[1], LEVEL_BGM[2].fallbackVideoId);
  bgm.setLevel(4);
  bgm.onEnded();
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').at(-1)[1], LEVEL_BGM[4].videoId);
});

test('music mute is remembered, and hiding the page pauses until it is visible', () => {
  const storage = memoryStorage();
  const { bgm, audio } = bgmHarness(storage);
  bgm.unlock();
  bgm.setLevel(1);
  assert.equal(bgm.toggleMute(), false);
  assert.equal(bgm.muted, true);
  assert.equal(storage.getItem(BGM_MUTE_KEY), '1');
  assert.equal(audio.log.at(-1)[0], 'audio-pause');
  const remembered = bgmHarness(storage);
  remembered.bgm.unlock();
  remembered.bgm.setLevel(1);
  assert.equal(remembered.audio.log.some((call) => call[0] === 'audio'), false);
  bgm.setHidden(true);
  bgm.setHidden(false);
  assert.equal(audio.log.filter((call) => call[0] === 'audio').length, 1);
  assert.equal(bgm.toggleMute(), true);
  assert.equal(storage.getItem(BGM_MUTE_KEY), '0');
  assert.deepEqual(audio.log.at(-1), ['audio', LEVEL_BGM[1].src]);
  bgm.setHidden(true);
  assert.equal(audio.log.at(-1)[0], 'audio-pause');
  bgm.setHidden(false);
  assert.deepEqual(audio.log.at(-1), ['audio', LEVEL_BGM[1].src]);
});

test('a youtube track loops again when it ends, and a silent level does not', () => {
  const { bgm, youtube } = bgmHarness();
  bgm.unlock();
  bgm.setLevel(3);
  bgm.onEnded();
  assert.deepEqual(
    youtube.log.filter((call) => call[0] === 'yt').map((call) => call[1]),
    ['pMHCp0sg7gg', 'pMHCp0sg7gg'],
  );
  bgm.setLevel(0);
  const plays = youtube.log.filter((call) => call[0] === 'yt').length;
  bgm.onEnded();
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').length, plays);
  assert.equal(bgm.track, null);
});

test('the birthday song is only the finale track', () => {
  assert.equal(VICTORY_BGM.type, 'youtube');
  assert.equal(VICTORY_BGM.videoId, 'eJbAvGXVYwM');
  assert.equal(VICTORY_BGM.fallbackVideoId, 'eqpZMW2riJc');
  assert.equal(VICTORY_BGM.label, '♪ 生日快乐');
  assert.equal(VICTORY_BGM.short, '♪ 生日快乐');
  const main = fs.readFileSync(path.join(root, 'js/td/main.js'), 'utf8');
  assert.match(main, /if \(campaignEnding\(level\)\) bgm\.playVictory\(\)/);
});

test('winning the campaign swaps level 5 for the birthday song and can leave it', () => {
  const { bgm, youtube } = bgmHarness();
  bgm.unlock();
  bgm.setLevel(5);
  bgm.onYouTubeError();
  assert.equal(bgm.videoId, LEVEL_BGM[5].fallbackVideoId);
  bgm.playVictory();
  assert.equal(bgm.videoId, VICTORY_BGM.videoId);
  assert.equal(bgm.track.short, '♪ 生日快乐');
  bgm.onEnded();
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').at(-1)[1], VICTORY_BGM.videoId);
  bgm.onYouTubeError();
  assert.equal(bgm.videoId, VICTORY_BGM.fallbackVideoId);
  bgm.setMuted(true);
  assert.equal(youtube.log.at(-1)[0], 'yt-pause');
  bgm.setMuted(false);
  assert.equal(youtube.log.filter((call) => call[0] === 'yt').at(-1)[1], VICTORY_BGM.fallbackVideoId);
  bgm.setLevel(2);
  assert.equal(bgm.videoId, LEVEL_BGM[2].videoId);
  bgm.setLevel(0);
  assert.equal(bgm.track, null);
  assert.equal(youtube.log.at(-1)[0], 'yt-stop');
});

test('the game lives under wythbd with cache v74', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const manifest = fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8');
  const audio = fs.readFileSync(path.join(root, 'js/engine/audio.js'), 'utf8');
  const bgm = fs.readFileSync(path.join(root, 'js/td/bgm.js'), 'utf8');
  assert.match(sw, /xingzhu-wythbd-v74/);
  assert.match(sw, /startsWith\('\/wythbd'\)/);
  assert.match(manifest, /"start_url": "\.\/"/);
  assert.match(manifest, /"scope": "\.\/"/);
  assert.match(audio, /xingzhu-wythbd-sound/);
  assert.match(bgm, /xingzhu-wythbd-bgm-muted/);
  const stale = [];
  const walk = (dir) => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        if (name === 'test') continue;
        walk(full);
        continue;
      }
      if (!/\.(js|mjs|html|css|json|webmanifest|md|txt)$/.test(name)) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (/\/escape\/|escape\/|xingzhu-escape/.test(text)) stale.push(path.relative(root, full));
    }
  };
  walk(root);
  assert.deepEqual(stale, []);
});

test('each birthday opens with the spoken intro', () => {
  assert.deepEqual(LEVEL1.intro, [
    { who: '小女孩', text: '唔……我这是在哪？手怎么变得这么小？' },
    { who: '玩具', text: '快把我们放到台子上！有东西要来偷蛋糕了！' },
  ]);
  assert.deepEqual(LEVEL2.intro, [
    { who: '小女孩', text: '咦，长高了一点……感觉自己好像变强了？' },
    { who: '小女孩', text: '行，那这次我也能帮上忙。' },
  ]);
  assert.deepEqual(LEVEL3.intro, [
    { who: '小女孩', text: '等等……这里怎么这么熟悉？' },
    { who: '小女孩', text: '不管了，先把蛋糕护住再说。' },
  ]);
  assert.deepEqual(LEVEL4.intro, [
    { who: '小女孩', text: '头没那么晕了，我好像在慢慢恢复……' },
    { who: '小女孩', text: '感觉快想起来我是谁了。' },
  ]);
  assert.deepEqual(LEVEL5.intro, [
    { who: '小女孩', text: '全想起来了！今天是我生日！' },
    { who: '小女孩', text: '谁也不能阻拦我过生日！' },
  ]);
  const ui = fs.readFileSync(path.join(root, 'js/td/ui.js'), 'utf8');
  assert.match(ui, /who === '小女孩'/);
  assert.match(ui, /'玩具': 'sprites\/td\/cowboy\.png'/);
  assert.match(ui, /portrait\(line\.who, model\.level\)/);
  assert.equal((ui.match(/function heroFace\(/g) || []).length, 1);
  assert.match(ui, /function introFace\(/);
});

test('the girl fights at short range and the ring uses that same reach', () => {
  const before = { age2: 82, age4: 118, age8: 140, age16: 150, age32: 158 };
  for (const level of [LEVEL1, LEVEL2, LEVEL3, LEVEL4, LEVEL5]) {
    const was = before[level.id];
    assert.ok(level.hero.range <= was * 0.55, level.id + ' ' + level.hero.range);
    assert.ok(level.hero.range >= was * 0.5, level.id + ' ' + level.hero.range);
  }
  assert.equal(LEVEL1.hero.range, 44);
  assert.equal(LEVEL1.hero.range / LEVEL1.tile, 2.2);
  const render = fs.readFileSync(path.join(root, 'js/td/render.js'), 'utf8');
  const sim = fs.readFileSync(path.join(root, 'js/td/sim.js'), 'utf8');
  assert.match(render, /ctx\.arc\(hero\.x, hero\.y, level\.hero\.range/);
  assert.match(sim, /enemiesInRange\(level, state, hero\.x, hero\.y, level\.hero\.range\)/);
  assert.match(sim, /nearestEnemy\(level, state, hero\.x, hero\.y, level\.hero\.range\)/);

  const state = createMatch(LEVEL1, { intro: false, quiet: true });
  const near = pointAlong(LEVEL1.points, 40);
  state.phase = 'wave';
  state.queue = [{ type: 'crab', in: 80 }];
  state.hero.x = near.x;
  state.hero.y = near.y;
  state.hero.cool = 0;
  state.hero.wind = 0;
  state.enemies = [{
    id: 1, type: 'crab', dist: 40, hp: 80, max: 80, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  }];
  step(state, LEVEL1, 0.05);
  assert.equal(state.hero.aim, 1);

  const far = createMatch(LEVEL1, { intro: false, quiet: true });
  far.phase = 'wave';
  far.queue = [{ type: 'crab', in: 80 }];
  far.hero.x = near.x;
  far.hero.y = near.y;
  far.hero.cool = 0;
  far.hero.wind = 0;
  far.enemies = [{
    id: 2, type: 'crab', dist: 40 + LEVEL1.hero.range + 24, hp: 80, max: 80, flash: 0, stun: 0, slow: 1, skill: 0, boss: false,
  }];
  step(far, LEVEL1, 0.05);
  assert.equal(far.hero.aim, undefined);
});

test('a boss spawn fires the rumble once', () => {
  const audio = fs.readFileSync(path.join(root, 'js/engine/audio.js'), 'utf8');
  const main = fs.readFileSync(path.join(root, 'js/td/main.js'), 'utf8');
  const sim = fs.readFileSync(path.join(root, 'js/td/sim.js'), 'utf8');
  assert.match(audio, /bossSpawn\(\)/);
  assert.match(audio, /if \(!enabled\) return;/);
  assert.match(audio, /148/);
  assert.match(audio, /lowpass/);
  assert.match(sim, /type: 'bossSpawn'/);
  assert.match(main, /audio\[event\.type\]/);

  const state = createMatch(LEVEL1, { intro: false, quiet: true });
  state.wave = 3;
  assert.equal(startWave(state, LEVEL1), true);
  state.queue = [{ type: 'bear', in: 0 }];
  state.events.length = 0;
  step(state, LEVEL1, 0.05);
  assert.equal(state.events.filter((event) => event.type === 'bossSpawn').length, 1);
  assert.equal(state.enemies.some((enemy) => enemy.boss), true);
  state.events.length = 0;
  for (let i = 0; i < 20; i++) step(state, LEVEL1, 0.05);
  assert.equal(state.events.filter((event) => event.type === 'bossSpawn').length, 0);

  const grunt = createMatch(LEVEL1, { intro: false, quiet: true });
  startWave(grunt, LEVEL1);
  grunt.events.length = 0;
  for (let i = 0; i < 40; i++) step(grunt, LEVEL1, 0.05);
  assert.equal(grunt.events.some((event) => event.type === 'bossSpawn'), false);
  assert.equal(grunt.enemies.some((enemy) => enemy.boss), false);
});
