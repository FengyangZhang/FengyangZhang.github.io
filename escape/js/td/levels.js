/**
 * One campaign, five birthdays. Later levels are another waypoint list,
 * a background, and one new helper. Only age 2 is built.
 */

import {
  BLOCKED,
  COLS,
  ROWS,
  SLOTS,
  TILE,
  WAYPOINTS,
  cellCenter,
  pathPoints,
  polylineLength,
  tracePath,
} from './layout.js';
import { level2Parts } from './level2.js';

const cells = tracePath(WAYPOINTS);
const points = pathPoints(cells);

const enemies = {
  crab: { name: '发条螃蟹', trait: '跑得飞快', hp: 90, speed: 104, steal: 1, coins: 8, r: 10 },
  clown: { name: '八音盒小丑', trait: '又慢又抗打', hp: 420, speed: 34, steal: 1, coins: 12, r: 13 },
  soldier: { name: '黑兵', trait: '成群结队', hp: 210, speed: 72, steal: 1, coins: 6, r: 10 },
  /** Early-wave copies. Boss escorts keep the full health above. */
  crabSoft: { name: '发条螃蟹', trait: '跑得飞快', hp: 81, speed: 104, steal: 1, coins: 8, r: 10, look: 'crab' },
  clownSoft: { name: '八音盒小丑', trait: '又慢又抗打', hp: 378, speed: 34, steal: 1, coins: 12, r: 13, look: 'clown' },
  soldierSoft: { name: '黑兵', trait: '成群结队', hp: 189, speed: 72, steal: 1, coins: 6, r: 10, look: 'soldier' },
  dash: { name: '跳蟹', trait: '跟着熊熊冲过来', hp: 70, speed: 130, steal: 1, coins: 3, r: 9, slip: true },
  bear: {
    name: '草莓熊',
    trait: '会给同伴回血，还会叫螃蟹来帮忙',
    hp: 9000,
    speed: 32,
    stunTaken: 0.82,
    steal: 1,
    coins: 18,
    r: 16,
    boss: true,
    period: 5.2,
    pause: 0,
    heal: 18,
    aura: 70,
  },
};

export const LEVEL1 = {
  id: 'age2',
  age: 2,
  name: '两岁',
  candle: 'age2',
  mapW: COLS * TILE,
  mapH: ROWS * TILE,
  tile: TILE,
  cells,
  points,
  pathLen: polylineLength(points),
  slots: SLOTS.map((slot) => ({ ...slot, ...cellCenter(slot) })),
  cake: { x: 158, y: 528 },
  heroStart: cellCenter({ x: 16, y: 30 }),
  cakeHp: 5,
  coins: 150,
  breakTime: 9,
  blocked: BLOCKED,
  place: '守蛋糕',
  winLine: '第一支蜡烛点着了。',
  guide: ['点地板让她走过去，她会自己扔积木', '点木头台子放帮手'],
  hero: { speed: 240, range: 82, damage: 8, cooldown: 0.5, shotSpeed: 240 },
  helpers: [
    {
      id: 'cowboy',
      name: '线仔',
      blurb: '套索定住一只玩具',
      upgradeText: '套得更久，打得更疼',
      kind: 'lasso',
      cost: 50,
      upgradeCost: 35,
      range: 112,
      damage: 18,
      cooldown: 0.95,
      stun: 0.7,
      shotSpeed: 200,
      up: { damage: 24, stun: 1.05, range: 116 },
    },
    {
      id: 'dino',
      name: '青青',
      blurb: '大吼一声，震伤一片',
      upgradeText: '吼得更响，伤得更重',
      kind: 'roar',
      cost: 55,
      upgradeCost: 40,
      range: 70,
      damage: 18,
      cooldown: 0.95,
      up: { damage: 24, range: 72 },
    },
    {
      id: 'slinky',
      name: '圈圈',
      blurb: '弹簧缠住，让玩具变慢',
      upgradeText: '缠得更紧，罩得更远',
      kind: 'slow',
      cost: 45,
      upgradeCost: 30,
      range: 82,
      slow: 0.62,
      up: { slow: 0.5, range: 96 },
    },
  ],
  enemies,
  /** Three regular waves, then the boss. Later levels keep this shape. */
  waves: [
    {
      banner: '第1波 · 小螃蟹',
      groups: [
        { type: 'crabSoft', count: 3, gap: 1.4 },
        { type: 'crabSoft', count: 3, gap: 1.15, pause: 2.6 },
      ],
    },
    {
      banner: '第2波 · 小丑',
      groups: [
        { type: 'clownSoft', count: 1, gap: 0.2 },
        { type: 'clownSoft', count: 1, gap: 0.2, pause: 4.2 },
      ],
    },
    {
      banner: '第3波 · 小兵',
      groups: [
        { type: 'soldierSoft', count: 3, gap: 0.55 },
        { type: 'soldierSoft', count: 3, gap: 0.5, pause: 2.6 },
      ],
    },
    {
      banner: '草莓熊来了',
      boss: true,
      groups: [
        { type: 'soldier', count: 6, gap: 0.36 },
        { type: 'crab', count: 5, gap: 0.3, pause: 0.8 },
        { type: 'clown', count: 1, gap: 0.2, pause: 1.1 },
        { type: 'soldier', count: 6, gap: 0.22, pause: 0.3 },
        { type: 'bear', count: 1, gap: 0.2, pause: 0.5 },
        { type: 'dash', count: 5, gap: 0.2, pause: 0.2 },
        { type: 'dash', count: 5, gap: 0.2, pause: 0.4 },
        { type: 'soldier', count: 3, gap: 0.34, pause: 0.4 },
      ],
    },
  ],
  intro: [
    { who: '线仔', text: '有坏玩具要来吃蛋糕，帮我守住它！' },
    { who: '线仔', text: '点木头台子，把我们放上去。' },
  ],
  bossLine: '乖哦，蛋糕分熊熊一口吧～',
};

const room2 = level2Parts();

export const LEVEL2 = {
  id: 'age4',
  age: 4,
  name: '四岁',
  candle: 'age4',
  mapKey: 'map2',
  heroSprite: 'girl4',
  heroSingle: true,
  mapW: room2.mapW,
  mapH: room2.mapH,
  tile: room2.tile,
  cells: room2.cells,
  points: room2.points,
  pathLen: room2.pathLen,
  slots: room2.slots,
  blocked: room2.blocked,
  cake: room2.cake,
  heroStart: room2.heroStart,
  cakeHp: 5,
  coins: 150,
  breakTime: 9,
  place: '幼儿园',
  winLine: '第二支蜡烛点着了。',
  guide: ['点地板，她会跑过去，积木扔得更远', '点木头台子放帮手'],
  pathColors: ['#fff6e0', '#ffe9b8', '#fff1cc', '#f6e2b4', '#fff8ea', '#ffe3c2'],
  hero: { speed: 250, range: 118, damage: 9, cooldown: 0.48, shotSpeed: 300, coinMult: 2 },
  helpers: [
    {
      id: 'dora',
      name: '哆啦A梦',
      blurb: '口袋一震，震开一片',
      upgradeText: '震得更响，伤得更重',
      kind: 'roar',
      cost: 55,
      upgradeCost: 40,
      range: 70,
      damage: 18,
      cooldown: 0.95,
      up: { damage: 24, range: 72 },
    },
    {
      id: 'copter',
      name: '竹蜻蜓',
      blurb: '飞过去，定住一个',
      upgradeText: '定得更久，打得更疼',
      kind: 'lasso',
      cost: 50,
      upgradeCost: 35,
      range: 112,
      damage: 18,
      cooldown: 0.95,
      stun: 0.7,
      shotSpeed: 200,
      up: { damage: 24, stun: 1.05, range: 116 },
    },
    {
      id: 'door',
      name: '任意门',
      blurb: '把门一开，把人送回去',
      upgradeText: '送得更远',
      kind: 'door',
      cost: 50,
      upgradeCost: 36,
      range: 100,
      damage: 7,
      cooldown: 1.2,
      push: 18,
      up: { damage: 11, push: 32, range: 108 },
    },
    {
      id: 'cloth',
      name: '时光巾',
      blurb: '把周围的时间变慢',
      upgradeText: '变得更慢，罩得更远',
      kind: 'slow',
      cost: 45,
      upgradeCost: 30,
      range: 82,
      slow: 0.62,
      up: { slow: 0.5, range: 96 },
    },
  ],
  enemies: {
    runner: { name: '跑跑', trait: '跑得飞快', hp: 127, speed: 120, steal: 1, coins: 7, r: 9, slip: true },
    hug: { name: '墩墩', trait: '抱着积木，又慢又结实', hp: 576, speed: 28, steal: 1, coins: 12, r: 13, armor: 0.74 },
    line: { name: '排排', trait: '成群结队', hp: 308, speed: 66, steal: 1, coins: 7, r: 11 },
    runnerSoft: { name: '跑跑', trait: '跑得飞快', hp: 104, speed: 120, steal: 1, coins: 7, r: 9, slip: true, look: 'runner' },
    lineSoft: { name: '排排', trait: '成群结队', hp: 252, speed: 66, steal: 1, coins: 7, r: 11, look: 'line' },
    teach: {
      name: '老师',
      trait: '吹哨子给小朋友加油，还会再叫人来',
      hp: 13000,
      speed: 30,
      stunTaken: 0.82,
      steal: 1,
      coins: 18,
      r: 18,
      boss: true,
      period: 5.4,
      pause: 0,
      heal: 20,
      aura: 72,
      summon: 'runner',
    },
  },
  /** Three regular waves, then the boss. Later levels keep this shape. */
  waves: [
    {
      banner: '第1波 · 跑跑',
      groups: [
        { type: 'runnerSoft', count: 3, gap: 1.3 },
        { type: 'runnerSoft', count: 3, gap: 1.1, pause: 2.4 },
      ],
    },
    {
      banner: '第2波 · 墩墩',
      groups: [
        { type: 'hug', count: 1, gap: 0.2 },
        { type: 'hug', count: 1, gap: 0.2, pause: 4.2 },
      ],
    },
    {
      banner: '第3波 · 排排',
      groups: [
        { type: 'lineSoft', count: 3, gap: 0.55 },
        { type: 'lineSoft', count: 3, gap: 0.5, pause: 2.5 },
      ],
    },
    {
      banner: '老师来啦',
      boss: true,
      groups: [
        { type: 'runner', count: 4, gap: 0.28 },
        { type: 'line', count: 3, gap: 0.34, pause: 1.1 },
        { type: 'runner', count: 2, gap: 0.3, pause: 0.8 },
        { type: 'line', count: 5, gap: 0.28, pause: 0.4 },
        { type: 'teach', count: 1, gap: 0.2, pause: 1.3 },
        { type: 'line', count: 3, gap: 0.34, pause: 0.9 },
        { type: 'runner', count: 2, gap: 0.3, pause: 0.7 },
        { type: 'runner', count: 4, gap: 0.26, pause: 0.5 },
      ],
    },
  ],
  intro: [
    { who: '哆啦A梦', text: '四岁啦。小朋友冲过来要吃蛋糕。' },
    { who: '哆啦A梦', text: '口袋里有宝贝。点木头台子，把我们放上去。' },
  ],
  bossLine: '小朋友们，集合！蛋糕分一块。',
};

/** Shown when the girl steps from one birthday to the next. Later ages can be added here. */
export const GROW = {
  age4: {
    from: 'sprites/td/toddler-idle.png',
    to: 'sprites/td/girl4.png',
    fromAge: '两岁',
    toAge: '四岁',
  },
};

export const CAMPAIGN = [
  { id: 'age2', age: 2, name: '两岁', candle: 'age2', implemented: true },
  { id: 'age4', age: 4, name: '四岁', candle: 'age4', implemented: true, newHelper: '哆啦A梦' },
  { id: 'age8', age: 8, name: '八岁', candle: 'age8', implemented: false, newHelper: '新帮手' },
  { id: 'age16', age: 16, name: '十六岁', candle: 'age16', implemented: false, newHelper: '新帮手' },
  { id: 'age32', age: 32, name: '三十二岁', candle: 'age32', implemented: false, newHelper: '新帮手' },
];

export function getLevel(id) {
  if (id === 'age2') return LEVEL1;
  if (id === 'age4') return LEVEL2;
  return null;
}
