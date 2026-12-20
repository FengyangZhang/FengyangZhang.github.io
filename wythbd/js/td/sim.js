/** Pure tower-defense rules. Rendering and audio listen to the returned state. */

import { CAMPAIGN } from './levels.js';
import { COLS, ROWS, cellCenter, isBlocked, pointAlong } from './layout.js';

function helperDef(level, tower) {
  const base = level.helpers.find((item) => item.id === tower.helperId);
  if (!base) return null;
  if (!tower.rank) return base;
  return { ...base, ...base.up };
}

function hypot(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function blockedAt(level, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (level.blocked) return level.blocked.has(x + ',' + y);
  return isBlocked(x, y);
}

function enemyPos(level, enemy) {
  return pointAlong(level.points, enemy.dist);
}

function nearestEnemy(level, state, x, y, range) {
  return enemiesInRange(level, state, x, y, range)[0] || null;
}

function isHidden(enemy) {
  return !!(enemy.cloak && !enemy.revealed);
}

function enemiesInRange(level, state, x, y, range) {
  const found = [];
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0 || isHidden(enemy)) continue;
    const at = enemyPos(level, enemy);
    const dist = hypot(x, y, at.x, at.y);
    if (dist <= range) found.push({ enemy, dist });
  }
  found.sort((a, b) => a.dist - b.dist);
  return found.map((item) => item.enemy);
}

function revealEnemy(state, level, enemy) {
  if (!enemy.cloak || enemy.revealed) return false;
  enemy.revealed = true;
  enemy.look = enemy.realLook || enemy.look;
  const short = !!state.reduceMotion;
  enemy.flash = short ? 0.16 : 0.32;
  enemy.pop = short ? 0.16 : 0.32;
  enemy.popMax = enemy.pop;
  const at = enemyPos(level, enemy);
  const life = short ? 0.4 : 0.95;
  const count = short ? 3 : 6;
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({ ang: (Math.PI * 2 * i) / count + 0.5, dist: short ? 14 : 30 });
  }
  pushFx(state, {
    kind: 'unveil',
    x: at.x,
    y: at.y - 18,
    life,
    max: life,
    stars,
    short,
  });
  return true;
}

function revealNear(state, level, x, y, range) {
  for (const enemy of state.enemies) {
    if (!enemy.cloak || enemy.revealed) continue;
    const at = enemyPos(level, enemy);
    if (hypot(x, y, at.x, at.y) <= range) revealEnemy(state, level, enemy);
  }
}

/** A cloaked thief borrows one real helper's face for this level. */
function helperDisguise(level) {
  const faces = (level.helpers || []).map((help) => help.id).filter(Boolean);
  if (!faces.length) return null;
  return faces[Math.floor(Math.random() * faces.length)];
}

const CLOAK_HINT = '有人伪装成伙伴混进来了！带小女孩走过去让他们现形';

/** Attack-rate multiplier from 好朋友 standing near this slot. 1.25 means 25% faster. */
export function towerHaste(state, level, slot) {
  let rate = 1;
  for (const other of state.towers) {
    if (other.slotId === slot.id) continue;
    const stats = helperDef(level, other);
    if (!stats || stats.kind !== 'cheer' || (other.mute || 0) > 0) continue;
    const home = level.slots.find((item) => item.id === other.slotId);
    if (!home) continue;
    if (hypot(home.x, home.y, slot.x, slot.y) <= stats.range) rate = Math.max(rate, stats.rate || 1.25);
  }
  return rate;
}

/** 1-based campaign slot. Age 2 is 1, age 16 is 4. */
export function levelNumber(level) {
  const idx = CAMPAIGN.findIndex((item) => item.id === level?.id);
  return idx < 0 ? 0 : idx + 1;
}

export function levelSkills(level) {
  const number = levelNumber(level);
  return {
    number,
    freeze: number >= 2,
    group: number >= 3,
    berserk: number >= 4,
  };
}

export const SKILL_CARDS = {
  2: { name: '定身', text: '所有敌人定住3秒（每关一次）' },
  3: { name: '群体攻击', text: '小女孩每次同时攻击两个敌人' },
  4: { name: '狂暴', text: '5秒内攻速变3倍、伤害提高（每关一次）' },
};

function unlockCard(level) {
  const card = SKILL_CARDS[levelNumber(level)];
  if (!card) return null;
  return { name: card.name, text: card.text, life: 6.5 };
}

function heroTargets(level, state) {
  const hero = state.hero;
  const pool = enemiesInRange(level, state, hero.x, hero.y, level.hero.range);
  const aimed = pool.find((enemy) => enemy.id === hero.aim);
  const first = aimed || pool[0];
  if (!first) return [];
  const targets = [first];
  if (levelSkills(level).group) {
    const second = pool.find((enemy) => enemy !== first);
    if (second) targets.push(second);
  }
  return targets;
}

/** Stars, hearts, and a few candle flames. The last level gets a bigger handful. */
function spawnCheer(state, level) {
  const finale = level.id === 'age32';
  const short = !!state.reduceMotion;
  const life = short ? 0.5 : (finale ? 2.4 : 2.0);
  const count = short ? 8 : (finale ? 40 : 18);
  const colors = finale
    ? ['#f3a0b4', '#f2c14e', '#fff6d0', '#e07a68', '#7eb6e8', '#ffd0e0']
    : ['#f2c14e', '#e07a68', '#fff6d0', '#7eb6e8', '#f3a0b4'];
  const shapes = finale ? ['heart', 'star', 'flame'] : ['star', 'heart'];
  for (let i = 0; i < count; i++) {
    pushFx(state, {
      kind: 'party',
      shape: shapes[i % shapes.length],
      color: colors[i % colors.length],
      x: Math.random() * level.mapW,
      y: Math.random() * level.mapH * 0.55 - 24,
      vx: Math.random() * 36 - 18,
      vy: 28 + Math.random() * 46,
      life,
      max: life,
    });
  }
}

function pushFx(state, fx) {
  if (state.quiet) return;
  state.fx.push(fx);
  if (state.fx.length > 64) state.fx.shift();
}

/** 0 whole, 1 wedge, 2 half, 3 last slice, -1 gone. */
export function cakeStage(bites, hp) {
  if (bites <= 0) return -1;
  if (bites >= hp) return 0;
  const eaten = hp - bites;
  if (eaten <= 1) return 1;
  if (eaten === 2) return 2;
  return 3;
}

function biteCake(state, level) {
  if (state.phase === 'lost') return;
  state.bites = Math.max(0, level.cakeHp - 1);
  pushFx(state, { kind: 'chomp', x: level.cake.x + 6, y: level.cake.y - 18, life: 0.45 });
  for (let i = 0; i < 8; i++) {
    pushFx(state, {
      kind: 'crumb',
      x: level.cake.x + (Math.random() * 18 - 9),
      y: level.cake.y - 14,
      vx: Math.random() * 40 - 20,
      vy: -18 - Math.random() * 30,
      life: 0.55 + Math.random() * 0.25,
      color: i % 2 ? '#e23b3b' : '#e2b15c',
    });
  }
  state.shake = 0.35;
  state.phase = 'lost';
  state.events.push({ type: 'chomp' });
}

export function hurt(state, level, enemy, amount, stun = 0) {
  const def = level.enemies[enemy.type];
  let taken = amount;
  if (amount > 0 && def?.armor) taken = Math.max(1, Math.round(amount * def.armor));
  let blamed = false;
  if (taken > 0 && def?.blame && (enemy.blameCd || 0) <= 0) {
    taken = Math.max(1, Math.round(taken * (def.blameKeep ?? 0.6)));
    enemy.blameCd = def.blameEvery || 2.6;
    blamed = true;
  }
  if (taken > 0) {
    enemy.hp -= taken;
    enemy.flash = 0.12;
    if (enemy.boss) state.shake = Math.max(state.shake, 0.16);
    const at = enemyPos(level, enemy);
    pushFx(state, { kind: 'num', x: at.x, y: at.y - 16, text: String(taken), life: 0.45 });
    if (blamed) passBlame(state, level, enemy, at, taken);
    pushFx(state, { kind: 'puff', x: at.x, y: at.y - 8, life: 0.22 });
    state.events.push({ type: 'hit' });
  }
  if (stun > 0 && !(enemy.boss && (enemy.holdImmune || 0) > 0)) {
    const applied = enemy.boss ? stun * BOSS_HOLD : stun * (def?.stunTaken ?? 1);
    if (applied > 0) {
      enemy.stun = Math.max(enemy.stun, applied);
      enemy.rope = Math.max(enemy.rope || 0, applied);
    }
  }
}

/** Bosses take a short hold, then walk free before they can be held again. */
const BOSS_HOLD = 0.38;
const BOSS_HOLD_IMMUNE = 3;
const BOSS_SLOW_FLOOR = 0.5;

/** Shrugs part of the hit onto a neighbor, or sprints when nobody is close enough to catch it. */
function passBlame(state, level, enemy, at, taken) {
  const def = level.enemies[enemy.type];
  const share = Math.max(1, Math.round(taken * (def.blameShare ?? 0.5)));
  let dump = null;
  let dumpD = def.blameRange || 92;
  for (const other of state.enemies) {
    if (other === enemy || other.hp <= 0) continue;
    const there = enemyPos(level, other);
    const dist = hypot(at.x, at.y, there.x, there.y);
    if (dist < dumpD) {
      dump = other;
      dumpD = dist;
    }
  }
  if (dump) {
    dump.hp -= share;
    dump.flash = 0.16;
    const there = enemyPos(level, dump);
    pushFx(state, { kind: 'pass', x: at.x, y: at.y - 10, x2: there.x, y2: there.y - 10, life: 0.45 });
    pushFx(state, { kind: 'num', x: there.x, y: there.y - 26, text: '甩锅', life: 0.7 });
    return;
  }
  enemy.burst = def.burstTime || 0.8;
  pushFx(state, { kind: 'num', x: at.x, y: at.y - 28, text: '甩锅', life: 0.7 });
}

function spawnEnemy(state, level, type, dist) {
  const def = level.enemies[type];
  const enemy = {
    id: state.uid++,
    type,
    dist: Math.max(0, dist),
    hp: def.hp,
    max: def.hp,
    flash: 0,
    stun: 0,
    rope: 0,
    slow: 1,
    skill: def.period || 0,
    boss: !!def.boss,
    air: !!def.air,
    slip: !!def.slip,
    cloak: !!def.cloak,
    revealed: false,
    realLook: def.look || type,
    look: def.cloak ? (helperDisguise(level) || def.disguise || def.look || type) : (def.look || type),
    summons: 0,
    holdImmune: 0,
    burst: 0,
    blameCd: 0,
    nip: 0,
    nipSlow: 1,
    phase: 1,
    rush: 1,
    meet: def.silence ? (def.meetIn ?? 5) : 0,
  };
  state.enemies.push(enemy);
  if (def.boss) {
    state.events.push({ type: 'bossSpawn' });
    state.shake = Math.max(state.shake || 0, 0.28);
  }
  if (!state.met[type]) {
    state.met[type] = true;
    if (def.cloak && !state.cloakTold) {
      state.cloakTold = true;
      state.cloakHint = { text: CLOAK_HINT, life: 5 };
    } else if (!state.seenName[def.name]) {
      state.seenName[def.name] = true;
      state.enemyTip = { type, life: 3.6 };
    }
  }
  if (def.boss && level.bossLine) {
    state.banner = { text: level.bossLine, life: 2.4 };
  }
  return enemy;
}

export function createMatch(level, opts = {}) {
  const showIntro = opts.intro !== false && level.intro?.length;
  return {
    levelId: level.id,
    phase: showIntro ? 'intro' : 'build',
    line: 0,
    wave: 0,
    bites: level.cakeHp,
    lit: opts.lit || 0,
    wonAt: 0,
    coins: level.coins,
    countdown: null,
    hero: {
      x: level.heroStart.x,
      y: level.heroStart.y,
      dest: null,
      mark: null,
      path: null,
      facing: 'down',
      cool: 0,
      wind: 0,
      toss: 0,
      act: 0,
      actLen: 0.72,
    },
    coinFrac: 0,
    towers: [],
    enemies: [],
    shots: [],
    drops: [],
    queue: [],
    fx: [],
    events: [],
    banner: null,
    shake: 0,
    time: 0,
    uid: 1,
    rewarded: false,
    quiet: !!opts.quiet,
    met: {},
    seenName: {},
    skill: levelSkills(level).freeze ? 'ready' : 'none',
    skillLeft: 0,
    rage: levelSkills(level).berserk ? 'ready' : 'none',
    rageLeft: 0,
    unlock: unlockCard(level),
    enemyTip: null,
    guide: showIntro ? null : { life: 6.5 },
  };
}

export function dismissIntro(state) {
  if (state.phase !== 'intro') return;
  state.phase = 'build';
  state.guide = { life: 6.5 };
}

function copyTowers(towers) {
  return towers.map((tower) => ({
    slotId: tower.slotId,
    helperId: tower.helperId,
    rank: tower.rank,
    cool: 0,
    pose: 0,
  }));
}

function rememberWave(state) {
  state.waveMark = {
    wave: state.wave,
    coins: state.coins,
    coinFrac: state.coinFrac || 0,
    bites: state.bites,
    towers: copyTowers(state.towers),
    heroX: state.hero.x,
    heroY: state.hero.y,
    skill: state.skill,
    skillLeft: state.skillLeft,
    rage: state.rage,
    rageLeft: state.rageLeft,
  };
}

export const SKILL_FREEZE = 3;
export const RAGE_TIME = 5;

function freezeField(state) {
  for (const enemy of state.enemies) {
    enemy.ice = 1;
    enemy.holdImmune = 0;
    enemy.stun = Math.max(enemy.stun, state.skillLeft);
    enemy.rope = Math.max(enemy.rope || 0, state.skillLeft);
  }
}

export function useSkill(state) {
  if (!state || state.phase !== 'wave' || state.skill !== 'ready') return false;
  state.skill = 'busy';
  state.skillLeft = SKILL_FREEZE;
  freezeField(state);
  pushFx(state, { kind: 'freeze', life: 0.45 });
  state.events.push({ type: 'freeze' });
  return true;
}

export function useRage(state) {
  if (!state || state.phase !== 'wave' || state.rage !== 'ready') return false;
  state.rage = 'busy';
  state.rageLeft = RAGE_TIME;
  state.events.push({ type: 'rage' });
  return true;
}

export function dismissUnlock(state) {
  if (!state?.unlock) return false;
  state.unlock = null;
  return true;
}

export function retryWave(state) {
  const mark = state.waveMark;
  if (state.phase !== 'lost' || !mark) return false;
  state.phase = 'build';
  state.wave = mark.wave;
  state.coins = mark.coins;
  state.coinFrac = mark.coinFrac || 0;
  state.bites = mark.bites;
  state.towers = copyTowers(mark.towers);
  state.hero.x = mark.heroX;
  state.hero.y = mark.heroY;
  state.hero.dest = null;
  state.hero.mark = null;
  state.hero.path = null;
  state.hero.cool = 0;
  state.hero.wind = 0;
  state.hero.act = 0;
  state.enemies = [];
  state.shots = [];
  state.drops = [];
  state.queue = [];
  state.fx = [];
  state.countdown = null;
  state.banner = { text: '再守这一波', life: 1.2 };
  state.shake = 0;
  state.skill = mark.skill;
  state.skillLeft = mark.skillLeft;
  state.rage = mark.rage;
  state.rageLeft = mark.rageLeft;
  return true;
}

export function startWave(state, level) {
  if (state.phase !== 'build') return false;
  if (state.wave >= level.waves.length) return false;
  rememberWave(state);
  const wave = level.waves[state.wave];
  let when = 0.7;
  state.queue = [];
  for (const group of wave.groups) {
    when += group.pause || 0;
    for (let i = 0; i < group.count; i++) {
      state.queue.push({ type: group.type, in: when });
      when += group.gap;
    }
  }
  state.countdown = null;
  state.phase = 'wave';
  state.banner = { text: wave.banner, life: 1.7 };
  state.events.push({ type: 'wave' });
  return true;
}

export function skipBreak(state, level) {
  if (state.phase !== 'build' || state.countdown == null) return false;
  return startWave(state, level);
}

export function placeTower(state, level, slotId, helperId) {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'intro') return false;
  if (!level.slots.some((slot) => slot.id === slotId)) return false;
  if (state.towers.some((tower) => tower.slotId === slotId)) return false;
  const help = level.helpers.find((item) => item.id === helperId);
  if (!help || state.coins < help.cost) return false;
  state.coins -= help.cost;
  state.towers.push({ slotId, helperId, rank: 0, cool: 0.15, land: 0.22 });
  state.events.push({ type: 'place' });
  return true;
}

export function upgradeTower(state, level, slotId) {
  const tower = state.towers.find((item) => item.slotId === slotId);
  if (!tower || tower.rank >= 1) return false;
  const help = level.helpers.find((item) => item.id === tower.helperId);
  if (!help || state.coins < help.upgradeCost) return false;
  state.coins -= help.upgradeCost;
  tower.rank = 1;
  tower.land = 0.22;
  state.events.push({ type: 'upgrade' });
  return true;
}

export function sellTower(state, level, slotId) {
  const index = state.towers.findIndex((item) => item.slotId === slotId);
  if (index < 0) return false;
  const tower = state.towers[index];
  const help = level.helpers.find((item) => item.id === tower.helperId);
  const spent = help.cost + (tower.rank ? help.upgradeCost : 0);
  state.coins += Math.round(spent * 0.6);
  state.towers.splice(index, 1);
  return true;
}

function cellOf(x, y, tile) {
  return {
    x: Math.max(0, Math.min(COLS - 1, Math.floor(x / tile))),
    y: Math.max(0, Math.min(ROWS - 1, Math.floor(y / tile))),
  };
}

function nearestOpen(level, x, y) {
  const tile = level.tile;
  const start = cellOf(x, y, tile);
  if (!blockedAt(level, start.x, start.y)) return { x: start.x, y: start.y, px: x, py: y };
  let best = null;
  let bestD = 1e9;
  for (let radius = 1; radius < 14; radius++) {
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const cx = start.x + dx;
        const cy = start.y + dy;
        if (blockedAt(level, cx, cy)) continue;
        const center = cellCenter({ x: cx, y: cy }, tile);
        const dist = Math.hypot(center.x - x, center.y - y);
        if (dist < bestD) {
          bestD = dist;
          best = { x: cx, y: cy, px: center.x, py: center.y };
        }
      }
    }
    if (best) return best;
  }
  return { x: start.x, y: start.y, px: x, py: y };
}

function lineClear(level, ax, ay, bx, by) {
  const tile = level.tile;
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / (tile * 0.45)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cell = cellOf(ax + (bx - ax) * t, ay + (by - ay) * t, tile);
    if (blockedAt(level, cell.x, cell.y)) return false;
  }
  return true;
}

function smoothPath(level, from, points) {
  const out = [];
  let ax = from.x;
  let ay = from.y;
  let i = 0;
  while (i < points.length) {
    let next = i;
    while (next + 1 < points.length && lineClear(level, ax, ay, points[next + 1].x, points[next + 1].y)) next += 1;
    out.push(points[next]);
    ax = points[next].x;
    ay = points[next].y;
    i = next + 1;
  }
  return out;
}

function findPath(level, from, goal) {
  const tile = level.tile;
  const start = cellOf(from.x, from.y, tile);
  const startOpen = !blockedAt(level, start.x, start.y);
  const key = (x, y) => x + ',' + y;
  if (start.x === goal.x && start.y === goal.y) return [{ x: goal.px, y: goal.py }];
  const blocked = (x, y) => (x === start.x && y === start.y && !startOpen ? false : blockedAt(level, x, y));
  const heuristic = (x, y) => Math.abs(x - goal.x) + Math.abs(y - goal.y);
  const open = [{ x: start.x, y: start.y, f: heuristic(start.x, start.y) }];
  const came = new Map();
  const score = new Map([[key(start.x, start.y), 0]]);
  const closed = new Set();
  while (open.length) {
    let pick = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[pick].f) pick = i;
    const cur = open.splice(pick, 1)[0];
    const here = key(cur.x, cur.y);
    if (closed.has(here)) continue;
    closed.add(here);
    if (cur.x === goal.x && cur.y === goal.y) {
      const cells = [cur];
      let walk = here;
      while (came.has(walk)) {
        const prev = came.get(walk);
        cells.push(prev);
        walk = key(prev.x, prev.y);
      }
      cells.reverse();
      const points = cells.slice(1).map((cell) => cellCenter(cell, tile));
      points.push({ x: goal.px, y: goal.py });
      return smoothPath(level, from, points);
    }
    const soFar = score.get(here) ?? 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || blocked(nx, ny)) continue;
      const nextKey = key(nx, ny);
      const nextScore = soFar + 1;
      if (nextScore >= (score.get(nextKey) ?? 1e9)) continue;
      score.set(nextKey, nextScore);
      came.set(nextKey, cur);
      open.push({ x: nx, y: ny, f: nextScore + heuristic(nx, ny) });
    }
  }
  return [{ x: goal.px, y: goal.py }];
}

/** Stick offset to a unit direction. Inside the deadzone the hero does not drift. */
export function joystickVector(dx, dy, radius = 1, deadzone = 0.18) {
  if (!(radius > 0)) return { x: 0, y: 0 };
  const dist = Math.hypot(dx, dy);
  if (dist <= radius * deadzone) return { x: 0, y: 0 };
  const clamped = Math.min(dist, radius);
  const power = (clamped / radius - deadzone) / (1 - deadzone);
  return { x: (dx / dist) * power, y: (dy / dist) * power };
}

/** What a tap on the map should do. Empty ground never walks the hero. */
export function mapTapKind({ slot = false, enemy = false } = {}) {
  if (slot) return 'slot';
  if (enemy) return 'enemy';
  return 'dismiss';
}

export function steerHero(state, level, vx, vy) {
  const hero = state?.hero;
  if (!hero) return;
  if (!level || state.phase === 'won' || state.phase === 'lost' || state.phase === 'intro') {
    hero.steer = null;
    return;
  }
  const power = Math.hypot(vx, vy);
  hero.path = null;
  hero.dest = null;
  hero.mark = null;
  if (power < 0.001) {
    hero.steer = null;
    return;
  }
  hero.steer = { x: vx / power, y: vy / power, power: Math.min(1, power) };
}

function heroCanStand(level, x, y) {
  const margin = 8;
  if (x < margin || y < margin || x > level.mapW - margin || y > level.mapH - margin) return false;
  const cell = cellOf(x, y, level.tile);
  return !blockedAt(level, cell.x, cell.y);
}

function slideHero(state, level, dt) {
  const hero = state.hero;
  const steer = hero.steer;
  if (!steer) return false;
  const stepDist = level.hero.speed * steer.power * dt;
  const nx = hero.x + steer.x * stepDist;
  const ny = hero.y + steer.y * stepDist;
  if (heroCanStand(level, nx, ny)) {
    hero.x = nx;
    hero.y = ny;
  } else if (heroCanStand(level, nx, hero.y)) {
    hero.x = nx;
  } else if (heroCanStand(level, hero.x, ny)) {
    hero.y = ny;
  }
  if (Math.abs(steer.x) > Math.abs(steer.y)) hero.facing = steer.x >= 0 ? 'right' : 'left';
  else if (Math.abs(steer.y) > 0.2) hero.facing = steer.y >= 0 ? 'down' : 'up';
  return true;
}

export function moveHero(state, level, x, y) {
  if (state.phase === 'won' || state.phase === 'lost' || state.phase === 'intro') return;
  const goal = nearestOpen(level, x, y);
  const hero = state.hero;
  if (Math.hypot(goal.px - hero.x, goal.py - hero.y) < 2) {
    hero.path = null;
    hero.dest = null;
    hero.mark = null;
    return;
  }
  hero.path = findPath(level, hero, goal);
  hero.mark = { x: goal.px, y: goal.py };
  hero.dest = hero.mark;
}

function walkHero(state, level, dt) {
  const hero = state.hero;
  const path = hero.path;
  if (!path || !path.length) {
    hero.dest = null;
    hero.mark = null;
    return;
  }
  const target = path[0];
  const dx = target.x - hero.x;
  const dy = target.y - hero.y;
  const dist = Math.hypot(dx, dy);
  const stepDist = level.hero.speed * dt;
  if (dist <= Math.max(1.5, stepDist)) {
    hero.x = target.x;
    hero.y = target.y;
    path.shift();
    if (!path.length) {
      hero.path = null;
      hero.dest = null;
      hero.mark = null;
    }
  } else {
    hero.x += (dx / dist) * stepDist;
    hero.y += (dy / dist) * stepDist;
    if (Math.abs(dx) > Math.abs(dy)) hero.facing = dx >= 0 ? 'right' : 'left';
    else if (Math.abs(dy) > 0.5) hero.facing = dy >= 0 ? 'down' : 'up';
  }
}

function collectDrops(state, level) {
  const hero = state.hero;
  const drops = [];
  for (const drop of state.drops) {
    if (hypot(hero.x, hero.y, drop.x, drop.y) <= 20) {
      const raw = drop.value * 0.95 * (level.hero.coinMult || 1);
      state.coinFrac = (state.coinFrac || 0) + raw;
      const gain = Math.floor(state.coinFrac + 1e-9);
      state.coinFrac -= gain;
      state.coins += gain;
      if (gain > 0) pushFx(state, { kind: 'coin', x: drop.x, y: drop.y, text: '+' + gain, life: 0.55 });
      state.events.push({ type: 'coin', x: drop.x, y: drop.y });
      continue;
    }
    drops.push(drop);
  }
  state.drops = drops;
}

function fire(state, level, x, y, target, speed, damage, stun, kind, pierce = 1, flourish = '', nip = 0, nipSlow = 1) {
  const at = enemyPos(level, target);
  state.shots.push({
    x,
    y,
    ox: x,
    oy: y,
    targetId: target.id,
    speed,
    damage,
    stun,
    kind,
    pierce,
    flourish,
    nip,
    nipSlow,
    life: 1.6,
    span: Math.max(36, hypot(x, y, at.x, at.y)),
    flown: 0,
  });
}

function pierceHit(state, level, shot, target) {
  hurt(state, level, target, shot.damage, shot.stun);
  if (shot.nip) {
    target.nip = Math.max(target.nip || 0, shot.nip);
    target.nipSlow = shot.nipSlow || 0.7;
  }
  if (shot.flourish) {
    const at = enemyPos(level, target);
    pushFx(state, { kind: 'impact', style: shot.flourish, x: at.x, y: at.y - 16, life: 0.32, dir: 1 });
  }
  const extra = (shot.pierce || 1) - 1;
  if (extra <= 0) return;
  const near = state.enemies
    .filter((enemy) => enemy !== target && enemy.hp > 0 && Math.abs(enemy.dist - target.dist) <= 56)
    .sort((a, b) => Math.abs(a.dist - target.dist) - Math.abs(b.dist - target.dist))
    .slice(0, extra);
  for (const enemy of near) hurt(state, level, enemy, shot.damage, 0);
}

export function step(state, level, dt) {
  dt = Math.max(0, Math.min(0.05, dt));
  state.time += dt;
  if (state.banner) {
    state.banner.life -= dt;
    if (state.banner.life <= 0) state.banner = null;
  }
  if (state.guide) {
    state.guide.life -= dt;
    if (state.guide.life <= 0) state.guide = null;
  }
  if (state.enemyTip) {
    state.enemyTip.life -= dt;
    if (state.enemyTip.life <= 0) state.enemyTip = null;
  }
  if (state.cloakHint) {
    state.cloakHint.life -= dt;
    if (state.cloakHint.life <= 0) state.cloakHint = null;
  }
  state.shake = Math.max(0, state.shake - dt);
  for (const fx of state.fx) {
    fx.life -= dt;
    if (fx.vx) fx.x += fx.vx * dt;
    if (fx.vy) {
      fx.y += fx.vy * dt;
      fx.vy += 70 * dt;
    }
  }
  state.fx = state.fx.filter((fx) => fx.life > 0);
  if (!slideHero(state, level, dt)) walkHero(state, level, dt);
  collectDrops(state, level);
  const heroEarly = state.hero;
  if (heroEarly.toss > 0) heroEarly.toss = Math.max(0, heroEarly.toss - dt);

  if (state.phase === 'build' && state.countdown != null) {
    state.countdown -= dt;
    if (state.countdown <= 0) startWave(state, level);
  }

  if (state.phase !== 'wave') return state;

  for (const item of state.queue) item.in -= dt;
  const due = state.queue.filter((item) => item.in <= 0);
  state.queue = state.queue.filter((item) => item.in > 0);
  for (const item of due) spawnEnemy(state, level, item.type, 0);

  if (state.skill === 'busy') {
    state.skillLeft = Math.max(0, state.skillLeft - dt);
    if (state.skillLeft > 0) freezeField(state);
    else {
      state.skill = 'spent';
      for (const enemy of state.enemies) enemy.ice = 0;
    }
  }
  for (const enemy of state.enemies) {
    enemy.flash = Math.max(0, enemy.flash - dt);
    if (enemy.pop) enemy.pop = Math.max(0, enemy.pop - dt);
    const wasHeld = enemy.stun > 0;
    enemy.stun = Math.max(0, enemy.stun - dt);
    enemy.rope = Math.max(0, (enemy.rope || 0) - dt);
    if (enemy.boss && wasHeld && enemy.stun <= 0) enemy.holdImmune = BOSS_HOLD_IMMUNE;
    if ((enemy.holdImmune || 0) > 0) enemy.holdImmune = Math.max(0, enemy.holdImmune - dt);
    enemy.slow = 1;
    enemy.rush = 1;
    if (!enemy.boss) continue;
    const def = level.enemies[enemy.type];
    enemy.skill -= dt;
    if (enemy.skill > 0) continue;
    enemy.skill = def.period;
    const here = enemyPos(level, enemy);
    const allies = state.enemies.filter((other) => {
      if (other === enemy || other.boss) return false;
      const at = enemyPos(level, other);
      return hypot(here.x, here.y, at.x, at.y) <= def.aura;
    });
    if (allies.length) {
      for (const ally of allies) ally.hp = Math.min(ally.max, ally.hp + def.heal);
      pushFx(state, { kind: 'heal', x: here.x, y: here.y, life: 0.45 });
    } else if (level.enemies[def.summon || 'crab'] && (def.summonCap == null || enemy.summons < def.summonCap)) {
      spawnEnemy(state, level, def.summon || 'crab', Math.max(0, enemy.dist - level.tile * 2));
      enemy.summons += 1;
    }
    state.events.push({ type: 'roar' });
  }

  for (const enemy of state.enemies) {
    const def = level.enemies[enemy.type];
    if (!def?.silence || enemy.boss || enemy.stun > 0) continue;
    enemy.meet -= dt;
    if (enemy.meet > 0) continue;
    enemy.meet = def.meetEvery || 8;
    if (state.towers.some((tower) => (tower.mute || 0) > 0)) continue;
    const here = enemyPos(level, enemy);
    let best = null;
    let bestD = def.meetRange || 110;
    for (const tower of state.towers) {
      const home = level.slots.find((item) => item.id === tower.slotId);
      if (!home) continue;
      const dist = hypot(here.x, here.y, home.x, home.y);
      if (dist <= bestD) {
        best = tower;
        bestD = dist;
      }
    }
    if (!best) continue;
    best.mute = def.silence;
    const home = level.slots.find((item) => item.id === best.slotId);
    pushFx(state, {
      kind: 'invite',
      x: here.x,
      y: here.y - 12,
      x2: home.x,
      y2: home.y - 16,
      life: 0.55,
    });
    pushFx(state, { kind: 'num', x: home.x, y: home.y - 28, text: '开会', life: 0.8 });
  }

  // Only her small halo unveils a disguise. 闺蜜 does the same from her slot.
  revealNear(state, level, state.hero.x, state.hero.y, 36);
  for (const tower of state.towers) {
    const stats = helperDef(level, tower);
    const slot = level.slots.find((item) => item.id === tower.slotId);
    if (!stats || !slot) continue;
    tower.mute = Math.max(0, (tower.mute || 0) - dt);
    tower.cool -= dt * towerHaste(state, level, slot);
    tower.pose = Math.max(0, (tower.pose || 0) - dt);
    if (tower.land) tower.land = Math.max(0, tower.land - dt);
    if (tower.mute > 0) continue;
    if (stats.reveal) revealNear(state, level, slot.x, slot.y, stats.range);
    if (stats.kind === 'cheer') {
      if (tower.cool <= 0 && stats.damage > 0) {
        const target = nearestEnemy(level, state, slot.x, slot.y, stats.range);
        if (target) {
          fire(state, level, slot.x, slot.y - 8, target, stats.shotSpeed || 260, stats.damage, 0, 'bolt');
          tower.cool = stats.cooldown || 1.1;
          tower.pose = 0.24;
        }
      }
      continue;
    }
    if (stats.kind === 'sweep') {
      if (tower.cool > 0) continue;
      const reach = stats.range;
      let anchor = 0;
      let best = Infinity;
      for (let i = 0; i < level.points.length; i++) {
        const p = level.points[i];
        const d = hypot(slot.x, slot.y, p.x, p.y);
        if (d < best) {
          best = d;
          anchor = i * (level.pathLen / Math.max(1, level.points.length - 1));
        }
      }
      let hit = false;
      for (const enemy of state.enemies) {
        if (isHidden(enemy)) continue;
        if (Math.abs(enemy.dist - anchor) > reach) continue;
        const at = enemyPos(level, enemy);
        if (hypot(slot.x, slot.y, at.x, at.y) > reach + 28) continue;
        hurt(state, level, enemy, stats.damage, 0);
        hit = true;
      }
      if (hit) {
        tower.cool = stats.cooldown;
        tower.pose = 0.42;
        pushFx(state, { kind: 'sweep', x: slot.x, y: slot.y, life: 0.4, reach });
        state.events.push({ type: 'whoosh' });
      }
      continue;
    }
    if (stats.kind === 'slow') {
      let caught = false;
      for (const enemy of state.enemies) {
        if (isHidden(enemy)) continue;
        const at = enemyPos(level, enemy);
        if (hypot(slot.x, slot.y, at.x, at.y) <= stats.range) {
          const resist = enemy.air || enemy.slip;
          let slow = resist ? 1 - (1 - stats.slow) * 0.35 : stats.slow;
          if (enemy.boss) slow = Math.max(slow, BOSS_SLOW_FLOOR);
          enemy.slow = Math.min(enemy.slow, slow);
          caught = true;
        }
      }
      if (caught && tower.cool <= 0 && stats.damage > 0) {
        const target = nearestEnemy(level, state, slot.x, slot.y, stats.range);
        if (target) hurt(state, level, target, stats.damage, 0);
        tower.pose = 0.32;
        tower.cool = stats.cooldown || 0.9;
      } else if (caught && tower.cool <= 0) {
        tower.pose = 0.32;
        tower.cool = 0.7;
      }
      continue;
    }
    if (tower.cool > 0) continue;
    if (stats.kind === 'door') {
      const target = nearestEnemy(level, state, slot.x, slot.y, stats.range);
      if (!target) continue;
      if (!target.boss) target.dist = Math.max(0, target.dist - (stats.push || 40));
      hurt(state, level, target, stats.damage, 0);
      tower.cool = stats.cooldown;
      tower.pose = 0.34;
      const at = enemyPos(level, target);
      pushFx(state, { kind: 'door', x: at.x, y: at.y, life: 0.35 });
      state.events.push({ type: 'whoosh' });
      continue;
    }
    if (stats.kind === 'roar') {
      let hit = false;
      for (const enemy of state.enemies) {
        if (isHidden(enemy)) continue;
        const at = enemyPos(level, enemy);
        if (hypot(slot.x, slot.y, at.x, at.y) <= stats.range) {
          hurt(state, level, enemy, stats.damage, 0);
          hit = true;
        }
      }
      if (hit) {
        tower.cool = stats.cooldown;
        tower.pose = 0.36;
        pushFx(state, { kind: 'roar', x: slot.x, y: slot.y, r: stats.range, life: 0.35 });
        state.events.push({ type: 'roar' });
      }
      continue;
    }
    const target = nearestEnemy(level, state, slot.x, slot.y, stats.range);
    if (!target) continue;
    const flourish = stats.id === 'hubby' ? 'heart' : '';
    fire(
      state, level, slot.x, slot.y - 8, target, stats.shotSpeed, stats.damage,
      stats.stun || 0, stats.kind, stats.pierce || 1, flourish, stats.nip || 0, stats.nipSlow || 0.7,
    );
    tower.cool = stats.cooldown;
    tower.pose = 0.34;
  }

  const hero = state.hero;
  const raging = state.rage === 'busy';
  const haste = raging ? 3 : 1;
  const heroDamage = raging ? Math.round(level.hero.damage * 1.5) : level.hero.damage;
  hero.cool -= dt * haste;
  if (hero.act > 0) hero.act = Math.max(0, hero.act - dt * haste);
  if (hero.wind > 0 && hero.cool <= 0) {
    hero.wind -= dt * haste;
    if (hero.wind <= 0) {
      const targets = heroTargets(level, state);
      targets.forEach((target, index) => {
        const muzzle = {
          toddler: [16, 18], girl4: [18, 20], girl8: [28, 20], girl16: [24, 32], girl32: [22, 34],
        }[level.heroSprite] || [16, 20];
        const dir = hero.facing === 'left' ? -1 : 1;
        const dx = dir * muzzle[0] + (index === 0 ? 0 : dir * 6);
        const dy = muzzle[1] + (index === 0 ? 0 : 6);
        fire(
          state,
          level,
          hero.x + dx,
          hero.y - dy,
          target,
          level.hero.shotSpeed,
          heroDamage,
          0,
          index === 0 ? 'block' : 'spark',
          1,
          level.heroSprite || 'toddler',
        );
      });
      if (targets.length) {
        hero.wind = 0;
        hero.toss = 0.16;
        hero.cool = level.hero.cooldown;
        pushFx(state, {
          kind: 'swing',
          style: level.heroSprite || 'toddler',
          x: hero.x,
          y: hero.y - 18,
          life: 0.26,
          dir: hero.facing === 'left' ? -1 : 1,
        });
        state.events.push({ type: 'shot' });
      }
    }
  } else if (hero.cool <= 0 && hero.wind <= 0) {
    const target = nearestEnemy(level, state, hero.x, hero.y, level.hero.range);
    if (target) {
      hero.wind = 0.18;
      hero.aim = target.id;
      hero.act = 0.72;
      hero.actLen = 0.72;
    }
  }
  if (state.rage === 'busy') {
    state.rageLeft = Math.max(0, state.rageLeft - dt);
    if (state.rageLeft <= 0.0001) {
      state.rageLeft = 0;
      state.rage = 'spent';
    }
  }

  const keptShots = [];
  for (const shot of state.shots) {
    shot.life -= dt;
    const target = state.enemies.find((enemy) => enemy.id === shot.targetId);
    if (!target || shot.life <= 0) continue;
    const at = enemyPos(level, target);
    const dist = hypot(shot.x, shot.y, at.x, at.y);
    const stepDist = shot.speed * dt;
    shot.flown = (shot.flown || 0) + stepDist;
    if (dist <= Math.max(8, stepDist)) {
      pierceHit(state, level, shot, target);
      continue;
    }
    shot.x += ((at.x - shot.x) / dist) * stepDist;
    shot.y += ((at.y - shot.y) / dist) * stepDist;
    keptShots.push(shot);
  }
  state.shots = keptShots;

  for (const enemy of state.enemies) {
    const def = level.enemies[enemy.type];
    if (!def?.traffic) continue;
    for (const other of state.enemies) {
      if (other === enemy || other.boss) continue;
      const behind = enemy.dist - other.dist;
      if (behind > 0 && behind < (def.trafficReach || 52)) {
        other.slow = Math.min(other.slow, def.trafficSlow || 0.6);
        other.jammed = 0.2;
      }
    }
  }
  for (const enemy of state.enemies) {
    const def = level.enemies[enemy.type];
    if (!enemy.boss || !def?.overtime) continue;
    const ratio = enemy.max ? enemy.hp / enemy.max : 1;
    const next = ratio <= 0.32 ? 3 : ratio <= 0.62 ? 2 : 1;
    if (next !== (enemy.phase || 1)) {
      enemy.phase = next;
      const here = enemyPos(level, enemy);
      pushFx(state, { kind: 'num', x: here.x, y: here.y - 30, text: next === 3 ? '冲刺' : '加班', life: 0.8 });
    } else enemy.phase = next;
    if (enemy.phase === 3) {
      for (const other of state.enemies) {
        if (other === enemy || other.boss) continue;
        if (Math.abs(other.dist - enemy.dist) < (def.overtimeReach || 90)) other.rush = Math.max(other.rush || 1, 1.18);
      }
    }
  }

  const alive = [];
  for (const enemy of state.enemies) {
    const def = level.enemies[enemy.type];
    let speed = def.speed;
    if (enemy.boss && def?.overtime) {
      speed *= enemy.phase === 3 ? def.overtime[1] : enemy.phase === 2 ? def.overtime[0] : 1;
    }
    speed *= enemy.rush || 1;
    if ((enemy.nip || 0) > 0) {
      speed *= enemy.nipSlow || 0.7;
      enemy.nip = Math.max(0, enemy.nip - dt);
    }
    if ((enemy.jammed || 0) > 0) enemy.jammed = Math.max(0, enemy.jammed - dt);
    if ((enemy.burst || 0) > 0) {
      speed *= def.burst || 1.7;
      enemy.burst = Math.max(0, enemy.burst - dt);
    }
    if ((enemy.blameCd || 0) > 0) enemy.blameCd = Math.max(0, enemy.blameCd - dt);
    if (enemy.stun > 0) speed = 0;
    else speed *= enemy.slow;
    enemy.dist += speed * dt;
    if (enemy.hp <= 0) {
      const at = enemyPos(level, enemy);
      state.drops.push({ x: at.x, y: at.y, value: def.coins });
      pushFx(state, { kind: 'puff', x: at.x, y: at.y, life: 0.45 });
      pushFx(state, { kind: 'gone', x: at.x, y: at.y - 8, life: 0.36, boss: !!enemy.boss });
      if (enemy.boss) {
        state.events.push({ type: 'bossDown' });
        state.shake = Math.max(state.shake, 0.4);
      } else {
        state.events.push({ type: 'defeat' });
      }
      continue;
    }
    if (enemy.dist >= level.pathLen) {
      biteCake(state, level);
      continue;
    }
    alive.push(enemy);
  }
  state.enemies = alive;

  if (state.phase === 'wave' && state.queue.length === 0 && state.enemies.length === 0) {
    state.wave += 1;
    if (state.wave >= level.waves.length) {
      state.phase = 'won';
      state.wonAt = state.time;
      state.countdown = null;
      spawnCheer(state, level);
      state.events.push({ type: level.id === 'age32' ? 'fanfare' : 'cheer' });
    } else {
      state.phase = 'build';
      state.countdown = level.breakTime;
      state.banner = { text: '歇一会儿', life: 1.2 };
      state.events.push({ type: 'clear' });
    }
  }
  if (state.phase === 'lost') state.events.push({ type: 'fail' });
  return state;
}
